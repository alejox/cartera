<script setup>
import { cerrar } from '../store'
import Icono from './Icono.vue'
defineProps({ titulo: String })
</script>

<template>
  <header>
    <h2>{{ titulo }}</h2>
    <button class="btn plano chico" aria-label="Cerrar" @click="cerrar"><Icono n="cerrar" /></button>
  </header>
</template>
