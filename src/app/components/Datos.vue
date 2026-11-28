<script setup>
import { ref, computed } from 'vue'
import { esSensible, avisar } from '../store'
import { copiar } from '../../shared/util'
import Icono from './Icono.vue'

const p = defineProps({ datos: Object })
const visibles = ref({})
const filas = computed(() => Object.entries(p.datos || {}).filter(([, v]) => v !== '' && v != null))

async function copiarValor(k, v) {
  avisar((await copiar(String(v))) ? `${k} copiado` : 'No se pudo copiar')
}
</script>

<template>
  <dl v-if="filas.length" class="datos">
    <template v-for="[k, v] in filas" :key="k">
      <dt>{{ k }}</dt>
      <dd>{{ esSensible(k) && !visibles[k] ? '••••••••' : v }}</dd>
      <span class="fila" style="justify-content: flex-end; gap: 0">
        <button v-if="esSensible(k)" class="btn plano chico" :aria-label="(visibles[k] ? 'Ocultar ' : 'Mostrar ') + k" @click="visibles[k] = !visibles[k]">
          <Icono n="ojo" />
        </button>
        <button class="btn plano chico" :aria-label="'Copiar ' + k" @click="copiarValor(k, v)"><Icono n="copiar" /></button>
      </span>
    </template>
  </dl>
</template>
