#!/usr/bin/env python3
"""Vérification automatique du hors ligne et de la mise à jour, avec Firefox sans fenêtre.

Utilisation, depuis le dossier du projet :  python3 tools/verif-hors-ligne.py
Nécessite Firefox (/Applications/Firefox.app). Python 3 seul, sans bibliothèque externe.

Le script travaille sur une COPIE temporaire du projet (le projet n'est jamais modifié) :
  1. sert la copie sur http://127.0.0.1:8765/calcul-mental/ (sous-dossier, comme GitHub Pages) ;
  2. ouvre l'app une première fois, avec réseau : le service worker met tout en cache ;
  3. ARRÊTE le serveur, recharge l'app et joue une question : tout doit marcher hors ligne ;
  4. relance le serveur avec une version 2 : sur l'écran d'accueil, l'app doit se recharger seule ;
  5. publie une version 3 pendant une partie : rien ne doit se recharger pendant la partie
     ni sur l'écran de fin ; la version 3 doit s'appliquer au retour au menu.
"""
import base64
import json
import os
import shutil
import socket
import struct
import subprocess
import sys
import tempfile
import time

FIREFOX = "/Applications/Firefox.app/Contents/MacOS/firefox"
PORT_APP = 8765
PORT_BIDI = 9333
URL = "http://127.0.0.1:%d/calcul-mental/" % PORT_APP
PROJET = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))


# ---------- Client WebSocket minimal (RFC 6455) ----------

class WebSocket:
    def __init__(self, hote, port, chemin):
        self.s = socket.create_connection((hote, port), timeout=60)
        cle = base64.b64encode(os.urandom(16)).decode()
        self.s.sendall(("GET %s HTTP/1.1\r\nHost: %s:%d\r\nUpgrade: websocket\r\nConnection: Upgrade\r\n"
                        "Sec-WebSocket-Key: %s\r\nSec-WebSocket-Version: 13\r\n\r\n" % (chemin, hote, port, cle)).encode())
        reponse = b""
        while b"\r\n\r\n" not in reponse:
            reponse += self.s.recv(1)
        if b" 101 " not in reponse.split(b"\r\n")[0]:
            raise RuntimeError("Connexion WebSocket refusée : " + reponse.decode(errors="replace"))

    def envoyer(self, texte):
        donnees = texte.encode()
        masque = os.urandom(4)
        entete = bytes([0x81])
        n = len(donnees)
        if n < 126:
            entete += bytes([0x80 | n])
        elif n < 65536:
            entete += bytes([0x80 | 126]) + struct.pack(">H", n)
        else:
            entete += bytes([0x80 | 127]) + struct.pack(">Q", n)
        self.s.sendall(entete + masque + bytes(b ^ masque[i % 4] for i, b in enumerate(donnees)))

    def _lire(self, n):
        out = b""
        while len(out) < n:
            morceau = self.s.recv(n - len(out))
            if not morceau:
                raise RuntimeError("WebSocket fermée")
            out += morceau
        return out

    def recevoir(self):
        message = b""
        while True:
            b1, b2 = self._lire(2)
            n = b2 & 0x7F
            if n == 126:
                n = struct.unpack(">H", self._lire(2))[0]
            elif n == 127:
                n = struct.unpack(">Q", self._lire(8))[0]
            masque = self._lire(4) if b2 & 0x80 else None
            donnees = self._lire(n)
            if masque:
                donnees = bytes(b ^ masque[i % 4] for i, b in enumerate(donnees))
            message += donnees
            if b1 & 0x80:
                return message.decode()


class Navigateur:
    """Pilotage de Firefox par WebDriver BiDi."""

    def __init__(self):
        self.profil = tempfile.mkdtemp(prefix="cm-profil-")
        with open(os.path.join(self.profil, "user.js"), "w") as f:
            f.write('user_pref("browser.shell.checkDefaultBrowser", false);\n'
                    'user_pref("datareporting.policy.dataSubmissionEnabled", false);\n'
                    'user_pref("toolkit.telemetry.reportingpolicy.firstRun", false);\n'
                    'user_pref("browser.aboutwelcome.enabled", false);\n')
        self.proc = subprocess.Popen([FIREFOX, "--headless", "--no-remote", "--profile", self.profil,
                                      "--remote-debugging-port", str(PORT_BIDI), "about:blank"],
                                     stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        for _ in range(100):
            try:
                self.ws = WebSocket("127.0.0.1", PORT_BIDI, "/session")
                break
            except OSError:
                time.sleep(0.3)
        else:
            raise RuntimeError("Firefox ne répond pas")
        self.n = 0
        self.commande("session.new", {"capabilities": {}})
        arbre = self.commande("browsingContext.getTree", {})
        self.contexte = arbre["contexts"][0]["context"]

    def commande(self, methode, params):
        self.n += 1
        self.ws.envoyer(json.dumps({"id": self.n, "method": methode, "params": params}))
        while True:
            m = json.loads(self.ws.recevoir())
            if m.get("id") == self.n:
                if m.get("type") == "error":
                    raise RuntimeError(methode + " : " + m.get("error", "") + " " + m.get("message", ""))
                return m["result"]

    def aller(self, url):
        self.commande("browsingContext.navigate", {"context": self.contexte, "url": url, "wait": "complete"})

    def recharger(self):
        self.commande("browsingContext.reload", {"context": self.contexte, "wait": "complete"})

    def js(self, expression):
        """Évalue une expression (promesse acceptée) et renvoie sa valeur JSON."""
        r = self.commande("script.evaluate", {
            "expression": "(async () => JSON.stringify(await (async () => { %s })()))()" % expression,
            "target": {"context": self.contexte}, "awaitPromise": True})
        if r.get("type") == "exception":
            raise RuntimeError("Erreur JavaScript : " + json.dumps(r.get("exceptionDetails", {}))[:500])
        return json.loads(r["result"]["value"])

    def fermer(self):
        try:
            self.proc.terminate()
            self.proc.wait(10)
        except Exception:
            self.proc.kill()
        shutil.rmtree(self.profil, ignore_errors=True)


# ---------- Serveur de la copie ----------

class Serveur:
    def __init__(self, racine):
        self.racine = racine
        self.proc = None

    def demarrer(self):
        self.proc = subprocess.Popen([sys.executable, "-m", "http.server", str(PORT_APP), "--bind", "127.0.0.1",
                                      "--directory", self.racine], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        for _ in range(50):
            try:
                socket.create_connection(("127.0.0.1", PORT_APP), timeout=1).close()
                return
            except OSError:
                time.sleep(0.1)
        raise RuntimeError("le serveur ne démarre pas")

    def arreter(self):
        if self.proc:
            self.proc.terminate()
            self.proc.wait(10)
            self.proc = None


def changer_version(copie, version):
    chemin = os.path.join(copie, "sw.js")
    with open(chemin, encoding="utf-8") as f:
        texte = f.read()
    import re
    texte = re.sub(r"const VERSION = \d+;", "const VERSION = %d;" % version, texte)
    with open(chemin, "w", encoding="utf-8") as f:
        f.write(texte)


# ---------- Le scénario ----------

ETAT = """
  const reg = await navigator.serviceWorker.getRegistration();
  return {
    marque: window.__marque || null,
    ecran: window.calculMental ? window.calculMental.ecran() : null,
    caches: await caches.keys(),
    controle: !!navigator.serviceWorker.controller,
    enAttente: !!(reg && reg.waiting),
    question: document.getElementById("question").textContent
  };
"""


def attendre(nav, condition, description, delai=20):
    fin = time.time() + delai
    etat = None
    while time.time() < fin:
        try:
            etat = nav.js(ETAT)
            if condition(etat):
                return etat
        except RuntimeError:
            pass  # page en cours de rechargement
        time.sleep(0.3)
    raise AssertionError("Délai dépassé : %s (dernier état : %s)" % (description, etat))


def verifier(condition, message):
    if not condition:
        raise AssertionError(message)
    print("  ok    " + message)


def main():
    if not os.path.exists(FIREFOX):
        print("Firefox est introuvable : cette vérification est impossible sur ce Mac.")
        return 2
    racine = tempfile.mkdtemp(prefix="cm-site-")
    copie = os.path.join(racine, "calcul-mental")
    shutil.copytree(PROJET, copie, ignore=shutil.ignore_patterns(".git", "tests", "tools", "*.md"))
    changer_version(copie, 1)
    serveur = Serveur(racine)
    nav = None
    try:
        print("\nVérification du hors ligne et de la mise à jour (Firefox sans fenêtre)")
        serveur.demarrer()
        nav = Navigateur()

        # 1. Premier lancement, avec réseau
        nav.aller(URL)
        e = attendre(nav, lambda e: e["controle"] and e["caches"] == ["calcul-mental-v1"], "installation du service worker")
        nb = nav.js("const c = await caches.open('calcul-mental-v1'); return (await c.keys()).length;")
        verifier(nb == 15, "premier lancement : les 15 fichiers sont en cache (calcul-mental-v1)")

        # 2. Hors ligne
        serveur.arreter()
        nav.recharger()
        e = nav.js("""
          const q = (s) => document.querySelector(s);
          q('[data-parcours="bidou"]').click();
          q('[data-operation="tout"]').click();
          q('[data-niveau="1"]').click();
          q('#btn-commencer').click();
          const icone = await fetch('icons/icon-192.png');
          return { question: q('#question').textContent, propositions: document.querySelectorAll('.proposition').length,
                   icone: icone.status, ecran: window.calculMental.ecran() };
        """)
        verifier(e["ecran"] == "jeu" and e["question"] and e["propositions"] == 4,
                 "hors ligne : l'app s'ouvre et une partie démarre (« %s »)" % e["question"])
        verifier(e["icone"] == 200, "hors ligne : les icônes sont servies par le cache")
        nav.recharger()  # retour à l'accueil (la partie en cours est abandonnée)

        # 3. Nouvelle version publiée, enfant sur l'accueil : rechargement automatique
        changer_version(copie, 2)
        serveur.demarrer()
        nav.js("window.__marque = 'avant'; return true;")
        nav.js("document.dispatchEvent(new Event('visibilitychange')); return true;")  # comme un retour au premier plan
        e = attendre(nav, lambda e: e["caches"] == ["calcul-mental-v2"] and e["marque"] is None and e["ecran"] == "accueil",
                     "passage à la version 2 depuis l'accueil")
        verifier(True, "version 2 sur l'accueil : téléchargée, activée, page rechargée, ancien cache supprimé")
        sel = nav.js("return JSON.parse(localStorage.getItem('calcul-mental.choix.v1'));")
        verifier(sel and sel.get("parcours") == "bidou" and sel.get("niveau") == 1, "les choix de l'enfant sont conservés après le rechargement")

        # 4. Nouvelle version publiée pendant une partie
        nav.js("""
          const reel = Date.now.bind(Date); window.__decalage = 0; Date.now = () => reel() + window.__decalage;
          window.__marque = 'partie';
          document.querySelector('#btn-commencer').click();
          return true;
        """)
        changer_version(copie, 3)
        nav.js("const r = await navigator.serviceWorker.getRegistration(); await r.update(); return true;")
        e = attendre(nav, lambda e: e["enAttente"], "téléchargement de la version 3 pendant la partie")
        time.sleep(1.5)
        e = nav.js(ETAT)
        verifier(e["marque"] == "partie" and e["ecran"] == "jeu" and "calcul-mental-v2" in e["caches"],
                 "version 3 prête pendant la partie : aucun rechargement, la partie continue")
        nav.js("window.__decalage = 61000; return true;")
        time.sleep(1.5)
        e = nav.js(ETAT)
        verifier(e["marque"] == "partie" and e["ecran"] == "fin", "écran de fin : toujours aucun rechargement")
        nav.js("document.getElementById('btn-menu').click(); return true;")
        e = attendre(nav, lambda e: e["caches"] == ["calcul-mental-v3"] and e["marque"] is None and e["ecran"] == "accueil",
                     "passage à la version 3 au retour au menu")
        verifier(True, "retour au menu : la version 3 s'applique aussitôt")
        print("\nVérification réussie.")
        return 0
    except AssertionError as ex:
        print("  ÉCHEC " + str(ex))
        return 1
    finally:
        if nav:
            nav.fermer()
        serveur.arreter()
        shutil.rmtree(racine, ignore_errors=True)


if __name__ == "__main__":
    sys.exit(main())
