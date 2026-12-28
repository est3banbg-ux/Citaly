"""Editor de Studio: al cambiar de paquete de sonidos, «Probar» baja los del paquete nuevo, y la vista previa pide cada archivo una sola vez.
(Va de la mano con reservas/prueba_studio_sonidos.py: los sonidos se adelantan una vez por archivo, no una vez por página.)"""
from ayuda_studio_editor import *

ST = {"v": 1, "on": True, "tema": "cuadros", "pal": "vitral", "eq": {}}


def sonido(u):
    return u.split("?")[0].endswith((".mp3", ".wav"))


with Banco() as b:
    d, u = barberia(ST); p = abrir_app(b, d, u, espera=1500, sin_sw=True); quitafondos(p); L = []
    p.on("request", lambda r: L.append(r.url.split("/studio/")[-1]) if sonido(r.url) and "vista=studio" in r.frame.url else None)      # solo lo que pide la vista previa
    abre_editor(p); tab(p, "son"); p.wait_for_selector(E + ".paqs .pq")

    def prueba():
        n = len(L); p.click(E + "#probar"); espera_vista(p); f = marco(p)
        for i in (0, 1):
            f.locator("#cstudio .st").nth(i).click(); p.wait_for_timeout(700)
        N = L[n:]; p.click(E + "#probar"); espera_vista(p); return N      # al volver a editar se abre otra página, con su propia bajada

    a = prueba(); b.ok("Con el de fábrica bajan los de fábrica, una vez cada uno", a and len(a) == len(set(a)) and not [x for x in a if "/cristal/" in x], a[:6])
    p.click(E + '.paqs .pq[data-p="cristal"]'); p.wait_for_timeout(500); c = prueba(); N = [x for x in c if "/cristal/" in x]
    b.ok("Al pasar a Cristal bajan los de Cristal, una vez cada uno", len(N) > 4 and len(N) == len(set(N)), c[:8]); b.ok("Sin errores", not p.errs, p.errs)
