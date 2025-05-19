import "../ace-editor/ace.js"
import "../styles/editor.css"


export const editor = ace.edit("editor")
export const consoleBox = ace.edit("console")
let consoleLine = 0
export const resetConsoleLine = () => consoleLine = 0
export const log = (message, color) => {
    consoleBox.session.insert({ row: consoleBox.session.getLength(), column: 0 }, `${message}\n`)
    setTimeout(() => {
        const line = consoleBox.renderer.$textLayer.element.childNodes[consoleLine]
        if (line) line.style.color = color || 'var(--accentColor)'
        consoleLine++
    }, 10)
}

document.getElementById('console').addEventListener("dblclick", (e) => {
    if (e.target.classList.contains("ace_line")) {
        navigator.clipboard.writeText(e.target.innerText)
        showToast('Copied to clipboard!', 1000)
    }
})

export function showToast(message, duration = 3000, type = 'info') {
    const container = document.getElementById('toast-container')

    const toast = document.createElement('div')
    toast.className = `toast toast-${type}`
    toast.textContent = message

    container.appendChild(toast)

    setTimeout(() => toast.classList.add('show'), 10)

    setTimeout(() => {
        toast.classList.remove('show')
        setTimeout(() => container.removeChild(toast), 300)
    }, duration)
}

export function initializeEditor() {
    const ace = window.ace
    ace.config.set('basePath', '/')

    consoleBox.setOptions({
        readOnly: true,
        showGutter: false,
        showPrintMargin: false,
        theme: "ace/theme/twilight",
        highlightActiveLine: false,
        highlightSelectedWord: false,
        highlightGutterLine: false,
    })

    editor.setOptions({
        printMargin: false,
        theme: "ace/theme/twilight",
        mode: "ace/mode/javascript",
    })

    return editor
}