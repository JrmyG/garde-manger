import { createApp } from 'vue'
import App from './App.vue'
import { useDisplay } from './composables/useDisplay'
import './style.css'

// Avant le premier affichage, pour ne pas voir le texte changer de taille.
useDisplay()

createApp(App).mount('#app')
