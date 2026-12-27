"""Prueba sin red. El archivo real del admin solo tiene acceso a dobles."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import os
base = Path(__file__).resolve().parents[3]
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv("CHROME","/usr/bin/chromium"))
    for width in [360,1280]:
        page = browser.new_page(viewport={"width":width,"height":800})
        page.set_content('<div id="fPlan"><div id="fWaa"></div><button data-u="waa"></button></div>')
        page.evaluate("""() => Object.assign(window,{E:{id:"demoA"},SUBS:{demoA:{},demoB:{demo:true}},
          BIZ:{}, ESTP:{tierDe:()=>"turbo"}, $:id=>document.getElementById(id),edRender:()=>{},render:()=>{},
          confirm:()=>true,prompt:()=>valor,toast:t=>avisos.push(t),avisos:[],pasos:[],
          db:{doc:path=>({set:async(d,o)=>{pasos.push([path,d,o])}})}}) && true""")
        page.add_script_tag(path=str(base/"admin/nuevo/whatsapp.js"))
        page.evaluate("render()")
        def probar(v):
            page.evaluate("v=>{window.valor=v;document.querySelector('[data-reserva-asis]').click()}",v)
        for v in [None,"http://inseguro.invalid","https://u:p@correo.invalid","https://a.invalid/"+"x"*201]:
            probar(v)
        assert page.evaluate("avisos.length") == 3
        for v in ["https://a.invalid/reservar",""]:
            probar(v)
        assert page.evaluate("pasos") == [["subs/demoA",{"asistReserva":v},{"merge":True}] for v in ["https://a.invalid/reservar",""]]
        page.evaluate("E.id='demoB';render()")
        assert not page.locator("[data-reserva-asis]").count()
        print(width, "OK cancelar, rechazar, guardar, quitar, demo")
        page.close()
    browser.close()
