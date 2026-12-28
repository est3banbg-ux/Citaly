"""Citaly Studio: lo más largo que puede salir, en los nueve diseños (aquí cuatro; los otros cinco en prueba_studio_letras_largas_2.py). Nombres de hasta 30 letras («María de los Ángeles Rodríguez», el tope de la app) y la fecha
más ancha («dom 30, 10:00»). En Tarjetas y Abanico el nombre se salía, en Piedras y Carpetas tapaba la fecha, y en Portada quedaba diminuto y la cabeza lo tapaba."""
import os, sys
sys.path.insert(0, os.path.dirname(__file__))
from ayuda_studio import *
from comun.base import Banco


with Banco() as b:
    revisa_largos(b, ("letrero", "franjas", "espejos", "cuadros"))
