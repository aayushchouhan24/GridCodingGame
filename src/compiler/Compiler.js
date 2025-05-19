import { evaluate } from 'mathjs'
import { consoleBox, log, resetConsoleLine } from '../components/Editor'

export default class Compiler {
    constructor() {
        this.variables = {}
        this.functions = {
            print: (args) => {
                log(args[0])
            },
            wait: async (args) => {
                return new Promise(resolve => setTimeout(resolve, parseInt(args[0], 10)))
            }
        }
    }

    addFunction(name, func) {
        this.functions[name] = func
    }

    async compile(code) {
        consoleBox.setValue('')
        resetConsoleLine()
        consoleBox.renderer.$textLayer.element.childNodes[0].style = ''

        const lines = code.split('\n').map(line => line.trim()).filter(line => line && !line.startsWith('//'))
        try {
            await this.executeLines(lines)
        } catch (error) {
            if (error && error.line !== undefined && error.message) {
                log(`Error: ${error.message} at line ${error.line}.`, 'red')
            } else {
                log(`Error: ${error.message}`, 'red')
            }
        }
    }

    async executeLines(lines, localVars = {}, startLine = 1) {
        let index = 0
        while (index < lines.length) {
            const line = lines[index]
            const currentLineNumber = startLine + index
            try {
                if (line.startsWith('let ') || line.startsWith('set ')) {
                    const match = line.match(/(?:let|set)\s+(\w+)\s*=\s*(.+)/)
                    if (!match) {
                        throw { message: 'Invalid syntax in variable declaration', line: currentLineNumber }
                    }
                    const varName = match[1]
                    const value = match[2]
                    this.variables[varName] = this.evaluateExpression(value, localVars, currentLineNumber)
                    index++
                } else if (line.startsWith('print(')) {
                    const args = this.getArgs(line)
                    await this.functions.print(args.map(arg => this.evaluateExpression(arg, localVars, currentLineNumber)))
                    index++
                } else if (line.startsWith('if ')) {
                    const match = line.match(/if\s*\((.+)\)\s*{/)
                    if (!match) {
                        throw { message: 'Invalid syntax in if statement', line: currentLineNumber }
                    }
                    const condition = match[1]
                    const block = this.getBlock(lines, index)
                    if (this.evaluateCondition(condition, localVars, currentLineNumber)) {
                        await this.executeLines(block, { ...localVars }, currentLineNumber + 1)
                    }
                    index += block.length + 2
                } else if (line.startsWith('while ')) {
                    const match = line.match(/while\s*\((.+)\)\s*{/)
                    if (!match) {
                        throw { message: 'Invalid syntax in while loop', line: currentLineNumber }
                    }
                    const condition = match[1]
                    const block = this.getBlock(lines, index)
                    while (this.evaluateCondition(condition, localVars, currentLineNumber)) {
                        await this.executeLines(block, { ...localVars }, currentLineNumber + 1)
                    }
                    index += block.length + 2
                } else if (line.startsWith('repeat(')) {
                    const match = line.match(/repeat\s*\((\d+)\)\s*{/)
                    if (!match) {
                        throw { message: 'Invalid syntax in repeat loop', line: currentLineNumber }
                    }
                    const times = parseInt(match[1], 10)
                    const block = this.getBlock(lines, index)
                    for (let i = 0; i < times; i++) {
                        await this.executeLines(block, { ...localVars }, currentLineNumber + 1)
                    }
                    index += block.length + 2
                } else if (line.startsWith('define ')) {
                    const match = line.match(/define\s+(\w+)\s*\((.*?)\)\s*{/)
                    if (!match) {
                        throw { message: 'Invalid syntax in function definition', line: currentLineNumber }
                    }
                    const funcName = match[1]
                    const params = match[2].split(',').map(p => p.trim()).filter(p => p)
                    const block = this.getBlock(lines, index)
                    this.functions[funcName] = async (args) => {
                        if (args.length < params.length) {
                            throw { message: `Function '${funcName}' expects ${params.length} arguments, but got ${args.length}.`, line: currentLineNumber }
                        }
                        const newLocalVars = { ...this.variables }
                        params.forEach((param, idx) => {
                            newLocalVars[param] = args[idx]
                        })
                        await this.executeLines(block, newLocalVars, currentLineNumber + 1)
                    }
                    index += block.length + 2
                } else if (line.startsWith('return ')) {
                    const returnValue = this.evaluateExpression(line.slice(7), localVars, currentLineNumber)
                    throw { return: returnValue }
                } else {
                    const funcCallMatch = line.match(/(\w+)\((.*?)\)/)
                    if (funcCallMatch) {
                        const funcName = funcCallMatch[1]
                        const args = this.getArgs(line)
                        if (this.functions[funcName]) {
                            const evaluatedArgs = this.parseArguments(args, localVars, currentLineNumber)
                            const result = this.functions[funcName](evaluatedArgs)
                            if (result instanceof Promise) {
                                await result
                            }
                        } else {
                            throw { message: `Function '${funcName}' is not defined`, line: currentLineNumber }
                        }
                    } else {
                        throw { message: 'Invalid syntax', line: currentLineNumber }
                    }
                    index++
                }
            } catch (error) {
                if (error && error.return !== undefined) {
                    throw error
                }
                throw error
            }
        }
    }

    getBlock(lines, startIndex) {
        const block = []
        let openBraces = 0
        for (let i = startIndex; i < lines.length; i++) {
            const line = lines[i]
            if (line.includes('{')) openBraces++
            if (line.includes('}')) openBraces--
            if (i !== startIndex) block.push(line)
            if (openBraces === 0) break
        }
        return block.slice(0, -1)
    }

    evaluateExpression(expr, localVars, lineNumber) {
        try {
            const funcCallMatch = expr.match(/(\w+)\((.*?)\)/)
            if (funcCallMatch) {
                const funcName = funcCallMatch[1]
                const args = this.getArgs(expr)
                if (this.functions[funcName]) {
                    const evaluatedArgs = this.parseArguments(args, localVars, lineNumber)
                    return this.functions[funcName](evaluatedArgs)
                } else {
                    throw { message: `Function '${funcName}' is not defined`, line: lineNumber }
                }
            }
            return evaluate(expr, { ...this.variables, ...localVars })
        } catch {
            throw { message: `Invalid expression '${expr}'`, line: lineNumber }
        }
    }

    evaluateCondition(condition, localVars, lineNumber) {
        try {
            return Boolean(this.evaluateExpression(condition, localVars, lineNumber))
        } catch {
            throw { message: `Invalid condition '${condition}'`, line: lineNumber }
        }
    }

    getArgs(line) {
        const argsMatch = line.match(/\((.*)\)/)
        if (argsMatch && argsMatch[1].trim()) {
            return this.splitArgs(argsMatch[1])
        }
        return []
    }

    splitArgs(argsString) {
        const args = []
        let currentArg = ''
        let inString = false
        let quoteType = ''
        for (let char of argsString) {
            if ((char === '"' || char === "'") && !inString) {
                inString = true
                quoteType = char
                currentArg += char
            } else if (char === quoteType && inString) {
                inString = false
                currentArg += char
            } else if (char === ',' && !inString) {
                args.push(currentArg.trim())
                currentArg = ''
            } else {
                currentArg += char
            }
        }
        if (currentArg) {
            args.push(currentArg.trim())
        }
        return args
    }

    parseArguments(args, localVars, lineNumber) {
        try {
            return args.map(arg => this.evaluateExpression(arg, localVars, lineNumber))
        } catch (err) {
            throw err
        }
    }

}


