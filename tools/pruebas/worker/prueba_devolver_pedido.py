#!/usr/bin/env python3
"""Si Claude le falla a la primera llamada de un pedido y otra llamada del mismo pedido ya pasó encima, el pedido se queda cobrado (devolverlo lo regalaba entero)."""
import os, subprocess, sys
aqui = os.path.dirname(os.path.abspath(__file__))
sys.exit(subprocess.run(["node", os.path.join(aqui, "devolver_pedido.mjs")]).returncode)
