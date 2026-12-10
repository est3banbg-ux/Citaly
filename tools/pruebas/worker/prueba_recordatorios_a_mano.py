#!/usr/bin/env python3
"""Recordatorios por WhatsApp también para las citas que el dueño mete a mano (waAuto.mano, 9 dic). Corre el worker.js real en Node con internet falso."""
import os, subprocess, sys
aqui = os.path.dirname(os.path.abspath(__file__))
sys.exit(subprocess.run(["node", os.path.join(aqui, "recordatorios_a_mano.mjs")]).returncode)
