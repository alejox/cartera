<script setup>
import { s, editar, crear, borrar } from '../store'
import Icono from '../components/Icono.vue'

function nuevaPlantilla() {
  crear('plantillas', { clave: 'p' + Date.now().toString(36), nombre: 'Nueva plantilla', texto: 'Hola {nombre}, ' })
}
</script>

<template>
  <section class="seccion">
    <header><h2>Tus plantillas</h2><button class="btn chico" @click="nuevaPlantilla"><Icono n="mas" />Nueva</button></header>
    <p class="tenue chico">Puedes usar {nombre}, {producto}, {vence}, {saldo}, {datos}, {negocio} y {numero}.</p>
    <div v-for="p in s.plantillas" :key="p.id" class="hoja relleno columna">
      <div class="fila">
        <input :value="p.nombre" type="text" aria-label="Nombre de la plantilla" @change="editar('plantillas', p.id, { nombre: $event.target.value })" />
        <button v-if="!['vence', 'cobro', 'datos', 'cambio'].includes(p.clave)" class="btn plano chico" aria-label="Borrar plantilla" @click="borrar('plantillas', p.id)"><Icono n="basura" /></button>
      </div>
      <textarea :value="p.texto" aria-label="Texto de la plantilla" @change="editar('plantillas', p.id, { texto: $event.target.value })"></textarea>
    </div>
  </section>
</template>
