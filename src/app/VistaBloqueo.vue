<script setup>
import { ir } from './store'
import { lic } from './licencia'
import { SOPORTE } from '../shared/config'

const titulos = {
  prueba_vencida: 'Tu prueba terminó',
  vencida: 'Tu plan venció',
  suspendida: 'Tu licencia está suspendida',
  revocada: 'Tu licencia fue cancelada',
  sin_conexion: 'No pudimos verificar tu licencia',
  sin_verificar: 'No pudimos verificar tu licencia',
  limite_dispositivos: 'Tu licencia ya está en todos sus dispositivos',
  otro_numero: 'Tu licencia es de otro número',
}
</script>

<template>
  <section class="hoja relleno columna bloqueo">
    <h1>{{ titulos[lic.estado] || 'Necesitas una licencia' }}</h1>
    <p v-if="lic.estado === 'sin_conexion' || lic.estado === 'sin_verificar'" class="tenue">
      Conéctate a internet y abre WhatsApp Web para verificarla de nuevo. TolkToc funciona hasta 72 horas sin conexión.
    </p>
    <p v-else-if="lic.estado === 'limite_dispositivos'" class="tenue">Desvincula un equipo desde Administrar licencia, en la barra de TolkToc dentro de WhatsApp Web.</p>
    <p v-else class="tenue">Para seguir usando TolkToc, activa una licencia. Tus datos siguen guardados y puedes descargar un respaldo cuando quieras.</p>
    <p class="tenue chico">Para comprar o renovar escríbenos a {{ SOPORTE.correo }}. La clave se activa desde el perfil, en la barra de TolkToc dentro de WhatsApp Web.</p>
    <div class="fila envuelve">
      <button class="btn primario" @click="ir('ajustes')">Ver licencia y respaldo</button>
    </div>
  </section>
</template>
