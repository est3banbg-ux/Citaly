"""Negocios de muestra con ~5 meses de citas creíbles (en colones) para Números: lo usan la prueba de pestañas
(prueba_numeros_pestanas.py) y el guion de capturas (tools/capturas_numeros.py). Todo inventado y con semilla fija:
sale igual cada vez. No toca datos reales.

muestra(tipo, hoy) -> (datos, usuario) para el Banco: tipo = "lavacar" (a domicilio con zonas, vehículos e insumos),
"barberia" (3 personas con «Elegir con quién»), "unas" (combos) o "taller" («Por cotizar»)."""
import datetime, os, random, sys
sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
from comun.base import ts  # noqa: E402

NOMBRES = ["Ana", "Luis", "María", "José", "Carlos", "Laura", "Andrés", "Sofía", "Diego", "Valeria", "Pablo", "Daniela", "Jorge", "Fernanda",
           "Ricardo", "Natalia", "Esteban", "Gabriela", "Mauricio", "Paola", "Kevin", "Melissa", "Allan", "Karla", "Rodolfo", "Tatiana", "Marco",
           "Silvia", "Fabián", "Adriana", "Randall", "Pamela", "Josué", "Wendy", "Bryan", "Yorleny", "Minor", "Marcela", "Greivin", "Hazel"]
APELLIDOS = ["Rodríguez", "Vargas", "Jiménez", "Mora", "Rojas", "Solano", "Araya", "Quesada", "Chaves", "Alfaro", "Castro", "Brenes",
             "Calderón", "Salazar", "Arias", "Herrera", "Montero", "Ulate", "Villalobos", "Campos"]
HOW = ["Instagram / Facebook", "WhatsApp", "Recomendación", "Google", "Pasaba por ahí", "Cliente que vuelve"]


def _horas(dias_abre, a, b):
    return [{"on": d in dias_abre, "a": a, "b": b} for d in range(7)]  # 0 = domingo


CONF = {
    "lavacar": dict(name="Lavacar Brillo Total", type="lavacar", hours=_horas({1, 2, 3, 4, 5, 6}, "07:00", "17:00"), lanes=2, home=True, goal=1400000,
                    mods={"vehiculo": True, "insumos": True}, veh=[{"n": "Sedán o hatchback", "x": 0}, {"n": "SUV", "x": 3000}, {"n": "Pick-up o 4x4", "x": 5000}],
                    zones=[{"n": "Alajuela centro", "fee": 0}, {"n": "Heredia", "fee": 2000}, {"n": "San José", "fee": 3000}, {"n": "Grecia", "fee": 4000}],
                    services=[("Lavado sencillo", 6000, 45, 1), ("Lavado completo", 10000, 75, 1), ("Encerado", 15000, 90, 0), ("Lavado de motor", 8000, 45, 0),
                              ("Aspirado y tapicería", 18000, 120, 0), ("Pulido de focos", 18000, 60, 0)],
                    peso=[3, 5, 2, 1, 1, 2], extras=[2, 3, 5], combo=.28, porDia=(3, 7), clientes=125, ritmos=[14, 21, 28, 28, 30], web=.45,
                    ins=[{"id": "i1", "n": "Shampoo para carro", "q": 1, "u": "galones", "min": 2}, {"id": "i2", "n": "Cera líquida", "q": 6, "u": "botellas", "min": 2},
                         {"id": "i3", "n": "Microfibras", "q": 3, "u": "paquetes", "min": 4}],
                    gastos=[("Alquiler del local", 180000, "Alquiler", 1), ("Luz y agua", 38000, "Servicios (luz, agua, internet)", 5), ("Anuncios en Facebook", 25000, "Publicidad", 10)],
                    material=("Productos de limpieza", 18000)),
    "barberia": dict(name="Barbería El Legado", type="barberia", hours=_horas({0, 2, 3, 4, 5, 6}, "09:00", "19:00"), brk={"a": "13:00", "b": "14:00"},
                     quien=True, quienAt=1, pros=[{"k": 0, "n": "Josué", "sv": [], "days": []}, {"k": 1, "n": "Randall", "sv": [], "days": [2, 3, 4, 5, 6]},
                                                  {"k": 2, "n": "Kevin", "sv": [], "days": [0, 4, 5, 6]}], lanes=3,
                     services=[("Corte de cabello", 6000, 30, 0), ("Corte + barba", 9000, 45, 0), ("Barba", 4000, 20, 0), ("Corte de niño", 5000, 30, 0), ("Cejas", 2000, 15, 0)],
                     peso=[6, 4, 2, 2, 1], extras=[2, 4], combo=.12, porDia=(10, 22), clientes=330, ritmos=[14, 21, 21, 28, 28], web=.55,
                     gastos=[("Alquiler del local", 250000, "Alquiler", 1), ("Luz, agua e internet", 45000, "Servicios (luz, agua, internet)", 5), ("Pago a barberos", 120000, "Salarios", 15),
                             ("Pago a barberos", 120000, "Salarios", 28)], material=("Navajas, ceras y talco", 22000)),
    "unas": dict(name="Uñas Bonitas Studio", type="unas", hours=_horas({1, 2, 3, 4, 5, 6}, "09:00", "18:00"), lanes=2,
                 services=[("Manicure", 7000, 45, 0), ("Pedicure", 9000, 60, 0), ("Acrílicas", 18000, 120, 0), ("Semipermanente", 10000, 60, 0), ("Relleno", 12000, 75, 0),
                           ("Diseño por uña", 1000, 15, 0)], peso=[4, 3, 2, 3, 3, 1], extras=[1, 5], combo=.4, porDia=(4, 9), clientes=140, ritmos=[14, 21, 28, 28], web=.5,
                 gastos=[("Alquiler del local", 120000, "Alquiler", 1), ("Luz e internet", 25000, "Servicios (luz, agua, internet)", 5)], material=("Esmaltes, limas y acrílico", 26000)),
    "taller": dict(name="Taller Calderón", type="taller", hours=_horas({1, 2, 3, 4, 5, 6}, "08:00", "17:00"), lanes=3,
                   services=[("Diagnóstico", 15000, 60, 0), ("Cambio de aceite", 25000, 60, 0), ("Revisión de frenos", 20000, 90, 0), ("Alineado y balanceo", 22000, 60, 0),
                             ("Reparación general", 0, 180, 0), ("Carga de aire acondicionado", 0, 90, 0)], peso=[3, 4, 2, 2, 2, 1], extras=[0, 3], combo=.15, porDia=(3, 7), clientes=300, ritmos=[60, 75, 85, 85], web=.3,
                   gastos=[("Alquiler del taller", 300000, "Alquiler", 1), ("Luz y agua", 55000, "Servicios (luz, agua, internet)", 5), ("Ayudante", 200000, "Salarios", 30)],
                   material=("Repuestos y lubricantes", 60000)),
}


def muestra(tipo, hoy=None, meses=5):
    cf = CONF[tipo]
    hoy = hoy or datetime.date.today()
    r = random.Random("citaly-" + tipo)
    svcs = [{"id": "s%d" % (i + 1), "n": n, "p": p, "d": d, "ic": "", **({"vx": True} if vx else {})} for i, (n, p, d, vx) in enumerate(cf["services"])]
    re = {"barberia": {"Corte de cabello": 1, "Corte + barba": 1}, "unas": {"Relleno": 1, "Manicure": 1}, "lavacar": {"Lavado completo": 1}, "taller": {"Cambio de aceite": 3}}.get(tipo, {})
    for s in svcs:
        if s["n"] in re:
            s["re"] = re[s["n"]]
    biz = {"name": cf["name"], "slug": "muestra-" + tipo, "type": tipo, "wa": "88887777", "addr": "Alajuela centro", "email": "dueno@prueba.test", "color": "#5a3be8",
           "logo": "", "hours": cf["hours"], "slot": 30, "lead": 2, "ahead": 21, "home": bool(cf.get("home")), "zones": cf.get("zones", []), "mods": cf.get("mods", {}),
           "veh": cf.get("veh", []), "services": svcs, "onb": {"hor": True, "svc": True, "look": True, "share": True}, "web": {}, "lanes": cf.get("lanes", 1),
           "askHow": True, "open": True, "clis": [], "created": ts(-160)}
    for k in ("brk", "quien", "quienAt", "pros", "ins", "goal"):
        if k in cf:
            biz[k] = cf[k]
    if tipo == "lavacar":
        biz["ref"] = {"on": True, "amt": 2000}
        biz["dep"] = {"tel": "88887777", "amt": 3000}
    datos = {"biz/U1": biz, "pub/" + biz["slug"]: dict(biz, biz="U1", tier="nitro")}

    # clientes: cada uno con su ritmo (unos vienen seguido, otros una vez)
    gente = []
    for i in range(cf["clientes"]):
        nom = "%s %s" % (NOMBRES[i % len(NOMBRES)], APELLIDOS[(i * 7 + i // len(NOMBRES)) % len(APELLIDOS)])
        ritmo = 0 if r.random() < .08 else r.choice(cf["ritmos"])  # 0 = vino (o viene) una sola vez; los demás vuelven a su ritmo
        gente.append({"n": nom + (" " + APELLIDOS[(i * 3) % len(APELLIDOS)] if i >= len(NOMBRES) * 2 else ""), "tel": "8%07d" % (3000000 + i * 137), "ritmo": ritmo, "zona": r.randrange(len(cf.get("zones", [{}]) or [{}])),
                      "veh": r.choice([0, 0, 1, 2]), "pro": r.randrange(3), "how": r.choice(HOW)})
    fijos = [g for g in gente if g["ritmo"] in (14, 21, 28, 30)][:12]
    for g in fijos:
        biz["clis"].append({"id": "c" + g["tel"], "n": g["n"], "tel": g["tel"], "cada": 15 if g["ritmo"] == 14 else 22 if g["ritmo"] == 21 else 30,
                            "svc": svcs[0]["n"], "svcs": [svcs[0]["n"]], "prox": "", "ubic": "", "nota": "", "at": 1})

    ini = hoy - datetime.timedelta(days=meses * 30)
    fin = hoy + datetime.timedelta(days=14)
    prox = {}  # cliente -> próxima fecha que le toca
    base = int(len(gente) * .45)  # casi la mitad ya eran clientes al empezar; los demás van llegando parejo mes a mes (clientes nuevos cada mes)
    for i, g in enumerate(gente):
        prox[g["n"]] = ini + datetime.timedelta(days=r.randrange(0, 30) if i < base else r.randrange(30, (hoy - ini).days + 10))
    n = 0
    visto = set()
    d = ini
    pago = ["SINPE", "SINPE", "SINPE", "Efectivo", "Efectivo", "Tarjeta"]
    while d <= fin:
        wd = (d.weekday() + 1) % 7  # 0 = domingo, como en la app
        h = cf["hours"][wd]
        if h["on"]:
            a, b = int(h["a"][:2]), int(h["b"][:2])
            crece = 0.75 + 0.35 * (d - ini).days / max(1, (fin - ini).days)  # el negocio crece un poco
            if d.month == 12:
                crece *= 1.15  # diciembre (aguinaldo) es temporada alta
            fuerte = 1.35 if wd in (5, 6) else 0.85 if wd in (2, 3) else 1
            cuantos = max(1, round(sum(cf["porDia"]) / 2 * r.uniform(.88, 1.12) * crece * fuerte))  # parejo: un día normal se parece a otro
            if d > hoy:
                cuantos = max(0, int(cuantos * (0.75 - 0.05 * (d - hoy).days)))
            ocup = {}
            for _ in range(cuantos):
                cand = sorted([g for g in gente if prox[g["n"]] <= d and (g["ritmo"] or g["n"] not in visto)], key=lambda g: prox[g["n"]])
                g = r.choice(cand[:3]) if cand else r.choice([g for g in gente if g["ritmo"] and g["n"] in visto] or [g for g in gente if g["ritmo"]])  # primero al que más le toca
                visto.add(g["n"])
                k = r.choices(range(len(svcs)), weights=cf["peso"])[0]
                ls = [svcs[k]]
                if r.random() < cf["combo"]:  # un extra de los que de verdad se suman (encerado, cejas, diseño…)
                    k2 = r.choice(cf["extras"])
                    if k2 != k:
                        ls.append(svcs[k2])
                vx = cf.get("veh") and g["veh"] or 0
                vex = cf["veh"][vx]["x"] if cf.get("veh") else 0
                lines = [{"n": s["n"], "p": s["p"] + (vex if s.get("vx") else 0)} for s in ls]
                dur = sum(s["d"] for s in ls)
                pro = g["pro"] if cf.get("pros") else None
                if pro is not None and cf["pros"][pro]["days"] and wd not in cf["pros"][pro]["days"]:
                    pro = 0
                lane = pro if pro is not None else r.randrange(cf.get("lanes", 1))  # sin «Elegir con quién»: cualquier cupo libre
                hh = None
                for _t in range(12):
                    if pro is None:
                        lane = r.randrange(cf.get("lanes", 1))
                    x = r.randrange(a * 2, b * 2 - max(1, dur // 30))
                    key = [(lane, x + i) for i in range(max(1, (dur + 29) // 30))]
                    if all(kk not in ocup for kk in key) and not (cf.get("brk") and 26 <= x < 28):
                        hh = x
                        for kk in key:
                            ocup[kk] = 1
                        break
                if hh is None:
                    continue
                n += 1
                fecha = d.isoformat()
                sub = sum(l["p"] for l in lines)
                disc = 1000 if r.random() < .08 and sub > 6000 else 0
                fee = 0
                zona = ""
                if cf.get("home") and r.random() < .7:
                    z = cf["zones"][g["zona"]]
                    zona, fee = z["n"], z["fee"]
                total = max(0, sub - disc + fee)
                web = r.random() < cf["web"]
                ant = r.choice([0, 0, 1, 1, 2, 3, 5, 7]) if web else r.choice([0, 0, 1, 2])
                creado = datetime.datetime(d.year, d.month, d.day, r.randint(a, b - 1), r.choice([0, 10, 25, 40, 55])) - datetime.timedelta(days=ant)
                if web and r.random() < .3:  # reservas de la página a deshoras (de noche o muy temprano)
                    creado = creado.replace(hour=r.choice([6, 19, 20, 20, 21, 21, 22]))
                if creado > datetime.datetime(d.year, d.month, d.day, hh // 2, 30 * (hh % 2)):
                    creado = datetime.datetime(d.year, d.month, d.day, hh // 2, 30 * (hh % 2)) - datetime.timedelta(hours=2)
                at = int(creado.timestamp() * 1000)
                j = {"id": "%d" % (17000000 + n), "cli": g["n"], "tel": g["tel"], "items": [l["n"] for l in lines], "lines": lines, "date": fecha,
                     "time": "%02d:%02d" % (hh // 2, 30 * (hh % 2)), "dur": dur, "sub": sub, "disc": disc, "fee": fee, "total": total, "how": "",
                     "note": "", "st": "Confirmada", "web": web, "src": "web" if web else "app", "at": at}
                if cf.get("veh"):
                    j["veh"] = cf["veh"][vx]["n"]
                if zona:
                    j["zone"] = zona
                if pro is not None:
                    j["wk"] = pro
                    j["who"] = cf["pros"][pro]["n"]
                    j["wkAt"] = at
                if r.random() < .8:
                    j["how"] = "Cliente que vuelve" if prox[g["n"]] > ini + datetime.timedelta(days=10) and r.random() < .5 else g["how"]
                if d < hoy - datetime.timedelta(days=2) or (d < hoy and r.random() < .95) or (d == hoy and hh < 20):  # hoy: lo de antes de las 10 ya se atendió
                    x = r.random()
                    j["st"] = "No vino" if x < .05 else "Cancelada" if x < .09 else "Lista"
                    if j["st"] == "Cancelada" and web and r.random() < .5:
                        j["chg"] = "cancelada"
                    if j["st"] == "Lista":
                        m = r.choice(pago)
                        pg = total if r.random() > .006 else max(0, total - 3000)
                        j["pays"] = [{"m": m, "a": pg, "at": int(datetime.datetime(d.year, d.month, d.day, 17).timestamp() * 1000)}] if pg else []
                        j["doneAt"] = int(datetime.datetime(d.year, d.month, d.day, 17).timestamp() * 1000)
                elif d < hoy:
                    j["st"] = "Confirmada"
                else:
                    j["st"] = "Por confirmar" if web and r.random() < .4 else "Confirmada"
                if web and r.random() < .1:
                    j["chg"] = j.get("chg") or "movida"
                if tipo == "lavacar" and web and j["st"] in ("Lista", "No vino") and r.random() < .3:  # adelanto por SINPE antes de la cita
                    j["pays"] = [{"m": "SINPE", "a": 3000, "at": at + 3600000}] + [dict(p, a=max(0, p["a"] - 3000)) for p in j.get("pays", [])]
                if tipo in ("lavacar", "barberia") and web and d >= hoy - datetime.timedelta(days=60) and r.random() < .6:  # recordatorio automático
                    j["waC"] = 1
                    j["waR"] = 1
                    j["waRd"] = fecha
                    if r.random() < .7:
                        j["waA"] = "si"
                        j["waAd"] = fecha + " " + j["time"]
                    if j["st"] == "No vino" and r.random() < .5:
                        j["st"] = "Lista"
                if tipo == "taller" and any(s["p"] == 0 for s in ls):
                    if j["st"] == "Lista":
                        j["total"] = j["sub"] = r.choice([45000, 65000, 85000, 120000])
                        j["pays"] = [{"m": "SINPE", "a": j["total"], "at": j.get("doneAt", at)}]
                datos["biz/U1/jobs/" + j["id"]] = j
                if g["ritmo"]:
                    prox[g["n"]] = d + datetime.timedelta(days=int(g["ritmo"] * r.uniform(.85, 1.05)))
                else:
                    prox[g["n"]] = d + datetime.timedelta(days=400)
        d += datetime.timedelta(days=1)

    # gastos de cada mes
    m0 = datetime.date(ini.year, ini.month, 1)
    k = 0
    while m0 <= hoy:
        for desc, amt, cat, dia in cf["gastos"]:
            f = m0.replace(day=min(dia, 28))
            if f <= hoy:
                k += 1
                datos["biz/U1/exp/E%03d" % k] = {"desc": desc, "amt": amt, "date": f.isoformat(), "cat": cat, "at": 1}
        for sem in (3, 10, 17, 24):
            f = m0.replace(day=sem)
            if f <= hoy:
                k += 1
                datos["biz/U1/exp/E%03d" % k] = {"desc": cf["material"][0], "amt": int(cf["material"][1] * r.uniform(.8, 1.2) // 500 * 500), "date": f.isoformat(), "cat": "Materiales", "at": 1}
        m0 = (m0 + datetime.timedelta(days=32)).replace(day=1)
    datos["subs/U1"] = {"status": "active", "tier": "nitro", "until": ts(60), "plan": "mensual"}
    return datos, {"uid": "U1", "email": "dueno@prueba.test"}


if __name__ == "__main__":
    for t in CONF:
        dd, _ = muestra(t)
        J = [v for k, v in dd.items() if "/jobs/" in k]
        print(t, len(J), "citas,", sum(1 for v in J if v["st"] == "Lista"), "atendidas,", len([1 for k in dd if "/exp/" in k]), "gastos")
