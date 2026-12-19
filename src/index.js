import './styles/main.css'
import { initializeEditor } from "./components/Editor.js"
import { initializeApp } from "./components/App.js"

document.addEventListener("DOMContentLoaded", () => {
  initializeEditor()
  initializeApp()
})
