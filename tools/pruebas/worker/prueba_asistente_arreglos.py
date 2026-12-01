#!/usr/bin/env python3
"""Asistente con IA (Worker): vueltas por turn con conversaciones cruzadas, sub-tope de las pruebas gratis, cobro atómico de los modos
de antes, vehiculo en proponer_cita y link de reservas en el texto del sistema. Corre el worker.js real en Node con internet falso."""
import os, subprocess, sys
aqui = os.path.dirname(os.path.abspath(__file__))
sys.exit(subprocess.run(["node", os.path.join(aqui, "asistente_arreglos.mjs")]).returncode)
