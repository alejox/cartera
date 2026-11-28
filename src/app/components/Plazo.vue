<script setup>
import { computed } from 'vue'
import { s } from '../store'
import { difDias, hoy, plazo } from '../../shared/util'

const p = defineProps({ fecha: String })
const clase = computed(() => {
  if (!p.fecha) return 'neutro'
  const d = difDias(p.fecha, hoy())
  if (d < 0) return 'vencido'
  if (d <= (Number(s.ajustes.diasAviso) || 3)) return 'pronto'
  return 'ok'
})
</script>

<template>
  <span class="plazo" :class="clase">{{ fecha ? plazo(fecha) : 'sin vencimiento' }}</span>
</template>
