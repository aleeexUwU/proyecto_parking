# Fase 1 · Programa de comprobación: parpadeo del LED integrado (GPIO 2 en la ESP32 DevKit)
from machine import Pin
import time

led = Pin(2, Pin.OUT)
for _ in range(10):
    led.value(1); print("LED encendido"); time.sleep(0.5)
    led.value(0); print("LED apagado");   time.sleep(0.5)
