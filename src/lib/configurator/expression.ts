/** A bounded arithmetic parser. Never executes JavaScript or accesses objects. */
export function evaluateExpression(expression: string, variables: Record<string, number>): number {
  if (expression.length > 500) throw new Error("Формула слишком длинная (до 500 символов)");
  const tokens = expression.match(/\d+(?:\.\d+)?|[A-Za-z][A-Za-z0-9_]*|[()+*/-]|\S/g) ?? [];
  if (!tokens.length || tokens.length > 150) throw new Error("Некорректная длина формулы");
  let position = 0;
  const checked = (n: number) => {
    if (!Number.isFinite(n) || Math.abs(n) > 1e12) throw new Error("Результат формулы недопустим");
    return n;
  };
  function factor(): number {
    const token = tokens[position++];
    if (token === "+") return factor();
    if (token === "-") return -factor();
    if (token === "(") {
      const result = sum();
      if (tokens[position++] !== ")") throw new Error("Не закрыта скобка");
      return result;
    }
    if (token && /^\d+(?:\.\d+)?$/.test(token)) return checked(Number(token));
    if (token && Object.hasOwn(variables, token)) return checked(variables[token]);
    throw new Error(`Неизвестное значение в формуле: ${token ?? "конец строки"}`);
  }
  function product(): number {
    let result = factor();
    while (tokens[position] === "*" || tokens[position] === "/") {
      const op = tokens[position++];
      const right = factor();
      if (op === "/" && right === 0) throw new Error("Деление на ноль");
      result = checked(op === "*" ? result * right : result / right);
    }
    return result;
  }
  function sum(): number {
    let result = product();
    while (tokens[position] === "+" || tokens[position] === "-") {
      const op = tokens[position++];
      const right = product();
      result = checked(op === "+" ? result + right : result - right);
    }
    return result;
  }
  const result = sum();
  if (position !== tokens.length) throw new Error("Лишние символы в формуле");
  return checked(result);
}
