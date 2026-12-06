#!/usr/bin/env python3
"""Pago de Polar (Worker, 5 dic 2026): plan anual y promo de Arranque de un solo mes (con los que venían de la promo vieja). Corre el worker.js real en Node."""
import os, subprocess, sys
aqui = os.path.dirname(os.path.abspath(__file__))
sys.exit(subprocess.run(["node", os.path.join(aqui, "polar_anual.mjs")]).returncode)
