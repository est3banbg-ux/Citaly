#!/usr/bin/env python3
"""País y moneda de cada negocio: Costa Rica y los negocios sin país siguen igual; Guatemala en quetzales y +502; el WhatsApp de Citaly no cambia. Corre en Node, sin navegador."""
import os, subprocess, sys
aqui = os.path.dirname(os.path.abspath(__file__))
sys.exit(subprocess.run(["node", os.path.join(aqui, "moneda_pais.mjs")]).returncode)
