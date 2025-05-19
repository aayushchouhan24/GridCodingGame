import './styles/main.css'
import { initializeEditor } from "./components/Editor.js"
import { initializeGame } from "./components/Game.js"

document.addEventListener("DOMContentLoaded", () => {
  initializeEditor()
  initializeGame()
})