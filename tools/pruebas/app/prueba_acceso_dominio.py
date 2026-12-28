"""Inicio de sesión en auth.citalyapp.com, en prueba: solo se usa con ?acceso=1. Sin eso, la app entra como siempre
y Facebook sigue escondido en celulares. Con ?acceso=1 cambia el dominio y Facebook sale también en el celular."""
import os, sys
sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
from comun.base import Banco

UA = "Object.defineProperty(navigator,'userAgent',{get:()=>'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Chrome/131.0 Mobile Safari/537.36'});"
ESPIA = """window.__CFG=[];(function(){var f;Object.defineProperty(window,'firebase',{configurable:true,get:function(){return f},set:function(v){
  if(v&&v.initializeApp&&!v.__e){var o=v.initializeApp;v.__e=1;v.initializeApp=function(c){window.__CFG.push(c&&c.authDomain);return o.apply(this,arguments)}}f=v}})})();"""
SALE = "()=>['fIn','suFb'].map(i=>!document.getElementById(i).hidden)"
VIEJO, NUEVO = "citaly-cb101.firebaseapp.com", "auth.citalyapp.com"

with Banco() as b:
    for ruta, cel, dom, fb in (("/app/", True, VIEJO, False), ("/app/", False, VIEJO, True), ("/app/?acceso=10", True, VIEJO, False),
                               ("/app/?nuevo=1", True, VIEJO, False), ("/app/?acceso=1", True, NUEVO, True), ("/app/?acceso=1", False, NUEVO, True),
                               ("/app/?nuevo=1&acceso=1", True, NUEVO, True),
                               # Dictamen del 27 dic: un «?acceso=1» metido en el valor de otro parámetro no es el parámetro.
                               ("/app/?volver=/app/?acceso=1", True, VIEJO, False), ("/app/?volver=/app/?acceso=1&nuevo=1", True, VIEJO, False),
                               ("/app/?texto=?acceso=1", False, VIEJO, True), ("/app/?volver=%2Fapp%2F%3Facceso%3D1", True, VIEJO, False),
                               ("/app/#?acceso=1", True, VIEJO, False), ("/app/?acceso=", True, VIEJO, False),
                               # Se lee como lo lee el navegador; repetido o con otro valor, no se prende.
                               ("/app/?acceso=%31", True, NUEVO, True), ("/app/?acceso=0&acceso=1", True, VIEJO, False),
                               ("/app/?acceso=1&acceso=1", True, VIEJO, False)):
        p = b.abrir(ruta, {}, None, ancho=390, alto=820, espera=1800, antes=ESPIA + (UA if cel else ""))
        e = "%s en %s" % (ruta, "celular" if cel else "compu")
        c, v = p.evaluate("window.__CFG"), p.evaluate(SALE)
        b.ok("%s: entra por %s" % (e, dom), c == [dom], c)
        b.ok("%s: Facebook %s" % (e, "sale" if fb else "sigue escondido"), v == [fb, fb], v)
        b.ok("%s: cfg.js no cambia" % e, p.evaluate("CITALY.fb.authDomain") == VIEJO and not p.errs, p.errs)
        p.context.close()
