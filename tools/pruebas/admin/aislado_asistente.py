"""Chromium local. Solo carga el JS real del admin y dobles de almacenamiento y red."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import os, re

base = Path(__file__).resolve().parents[3]
js = (base / "admin/nuevo/whatsapp.js").read_text()
js, veces = re.subn(r'BOT_URL="[^"]*"', 'BOT_URL="https://bot.invalid"', js)  # nunca el Worker de verdad
assert veces == 1
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv("CHROME", "/usr/bin/chromium"))
    for width in [360, 1280]:
        page = browser.new_page(viewport={"width": width, "height": 800})
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.route("**/*", lambda r: r.fulfill(content_type="text/html", body="""
          <div id="fPlan"><div id="fWaa"></div><button data-u="waa"></button></div>"""))
        page.goto("https://app.invalid/")
        page.evaluate("""() => {
          Object.assign(window, {E:{id:"demoA"}, SUBS:{demoA:{asist:true},demoB:{asist:false}},
            BIZ:{}, ESTP:{tierDe:()=>"turbo"}, $:id=>document.getElementById(id),
            edRender:()=>{},render:()=>{},confirm:()=>true,toast:t=>avisos.push(t),avisos:[],
            auth:{currentUser:{getIdToken:async()=>"ficticio"}},pasos:[],modo:"caido",
            db:{doc:path=>({set:async(d,o)=>{
              if(!o.merge||path!=="subs/"+E.id||Object.keys(d).join()!=="asist")throw Error();
              pasos.push("guardar");if(modo==="noGuarda")throw Error();
              Object.assign(SUBS[E.id],d);
            }})},
            fetch:async(url,o)=>{
              if(url!=="https://bot.invalid/admin/asistente"||o.method!=="POST"||o.headers.authorization!=="Bearer ficticio")throw Error();
              let d=JSON.parse(o.body);if(Object.keys(d).join()!=="negocio")throw Error();
              pasos.push(d.negocio);
              if(modo==="caido")throw Error();
              return {ok:true,json:async()=>({ok:true,negocio:modo==="cruzado"?"demoB":d.negocio,apagado:!SUBS[d.negocio].asist})}
            }
          })
        }""")
        page.add_script_tag(content=js)
        page.evaluate("render()")
        def tocar(mode):
            page.evaluate("""m=>{modo=m;const b=document.querySelector('[data-asis]');b.click();b.click()}""", mode)
            page.wait_for_function("!document.querySelector('[data-asis]').disabled")
        tocar("caido")
        assert page.evaluate("pasos") == ["guardar","demoA","demoA"]
        assert "no confirmó" in page.locator('[role=alert]').inner_text()
        assert not page.evaluate("avisos.length")
        page.evaluate('E.id="demoB";render()')
        assert page.locator('[data-asis]').inner_text() == "Prender asistente"
        page.evaluate('E.id="demoA";render()')
        tocar("cruzado")
        assert "no confirmó" in page.locator('[role=alert]').inner_text()
        tocar("bien")
        assert page.evaluate("avisos.pop()") == "Apagado ✓"
        assert page.evaluate("pasos.filter(x=>x==='guardar').length") == 1
        tocar("bien")
        assert page.evaluate("avisos.pop()") == "Prendido en Citaly ✓"
        assert page.evaluate("SUBS.demoA.asist && !SUBS.demoB.asist")
        tocar("noGuarda")
        assert page.evaluate("pasos.at(-1)") == "guardar"
        assert "No se pudo guardar" in page.evaluate("avisos.pop()")
        assert not errors, errors
        print(width, "OK orden, doble toque, reintento, caída, cruce, confirmaciones, fallo de escritura")
        page.close()
    browser.close()
