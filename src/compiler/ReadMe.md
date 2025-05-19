# Compiler

## Overview

The `Compiler` is a custom script interpreter designed to execute a bespoke scripting language. It supports variable declarations, function definitions, control structures (`if`, `while`, `repeat`), and built-in functions like `print` and `wait`. Leveraging the [mathjs](https://mathjs.org/) library, it enables robust and flexible mathematical and logical computations within scripts.

## Features

  - **Variable Management:** Declare and manipulate variables using the `set` keyword.
  - **Function Definitions:** Define custom functions with parameters using the `define` keyword.
  - **Control Structures:** Utilize `if`, `while`, and `repeat` statements to control execution flow.
  - **Built-in Functions:**
    - `print(args)`: Outputs the provided argument to the console.
    - `wait(args)`: Pauses execution for a specified duration (in milliseconds).
  - **Expression Evaluation:** Parse and evaluate mathematical and logical expressions seamlessly.
  - **Extensible:** Add custom functions to extend compiler capabilities.

## Installation

Ensure you have [Node.js](https://nodejs.org/) installed. Then, install the required dependencies:

```bash
npm install mathjs
```

## Usage

### Importing the Compiler

```javascript:src/components/Compiler.js
import Compiler from './src/compiler/Compiler.js'

const compiler = new Compiler()
```

### Adding Custom Functions

Extend the compiler with custom functions using the `addFunction` method:

```javascript:src/components/Compiler.js
compiler.addFunction('greet', (args) => {
    console.log(`Hello, ${args[0]}!`)
})
```

### Compiling and Executing Code

Provide your script as a string to the `compile` method:

```javascript:src/components/Compiler.js
const script = `
    set x = 10
    print(x)
    define add(a, b) {
        set result = a + b
        print(result)
        return result
    }
    add(5, 7)
`

compiler.compile(script)
```

### Sample Script

```javascript
const script = `
    set count = 5
    while (count > 0) {
        print(count)
        set count = count - 1
    }
    print("Countdown complete!")
`;
compiler.compile(script);
```

## Script Syntax

### Variable Declaration

Declare variables using the `set` keyword:

```
set variableName = expression
```

### Function Definition

Define functions with parameters:

```
define functionName(param1, param2) {
    // function body
    return expression
}
```

### Control Structures

- **If Statement**

  ```
  if (condition) {
      // code block
  }
  ```

- **While Loop**

  ```
  while (condition) {
      // code block
  }
  ```

- **Repeat Loop**

  ```
  repeat(times) {
      // code block
  }
  ```

### Function Calls

Invoke functions by their name followed by arguments:

```
functionName(arg1, arg2)
```

### Built-in Functions

- **print**

  Outputs the provided argument to the console.

  ```
  print("Hello, World!")
  ```

- **wait**

  Pauses execution for the specified duration in milliseconds.

  ```
  wait(1000)
  ```

## Methods

### `addFunction(name, func)`

Adds a custom function to the compiler.

- **Parameters:**
  - `name` (string): The name of the function.
  - `func` (function): The function implementation.

### `compile(code)`

Compiles and executes the provided script.

- **Parameters:**
  - `code` (string): The script to compile.

## Example

```javascript:examples/sampleScript.js
import Compiler from './src/components/Compiler.js'

const compiler = new Compiler()

const script = `
    set a = 5
    set b = 10
    define multiply(x, y) {
        set result = x * y
        print(result)
        return result
    }
    multiply(a, b)
    if (result > 40) {
        print("Result is greater than 40")
    }
`

compiler.compile(script)
```

This script defines two variables `a` and `b`, a function `multiply` that multiplies two numbers, and an `if` statement to check the result.

## Error Handling

The compiler provides descriptive error messages indicating the type of error and the line number where it occurred. Ensure your script follows the correct syntax to avoid compilation errors.


## License

This project is licensed under the [MIT License](LICENSE).