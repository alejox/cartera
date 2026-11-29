<script setup>
import { computed } from 'vue'
import { s } from '../store'
import { MODULOS_INFO } from '../modulos'

const info = computed(() => MODULOS_INFO[s.vista.modulo] || { titulo: 'Módulo', texto: '' })
</script>

<template>
  <section class="hoja vacio columna modulo-pronto">
    <h2>{{ info.titulo }}</h2>
    <p>{{ info.texto }}</p>
    <p v-if="s.vista.fase" class="tenue chico">Llega en la fase {{ s.vista.fase }} del plan de TolkToc.</p>
  </section>
</template>
