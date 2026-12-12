import { fail, finite } from './core.ts';

const expressions = new Set([
  'add', 'subtract', 'multiply', 'divide', 'mod', 'pow', 'unaryPlus', 'unaryMinus', 'factorial',
]);
const functions = new Set([
  'abs', 'acos', 'asin', 'atan', 'atan2', 'cbrt', 'ceil', 'cos', 'cosh', 'exp', 'floor', 'hypot',
  'ln', 'log', 'log10', 'log2', 'max', 'min', 'mod', 'nthRoot', 'pow', 'round', 'sign', 'sin',
  'sinh', 'sqrt', 'tan', 'tanh', 'trunc',
]);
const constants = new Set(['pi', 'e', 'tau', 'phi']);

export async function calculate(expression: string): Promise<number> {
  if (!expression.trim()) fail();
  if (expression.length > 512) fail('tooLong');
  // Only numeric expressions and direct calls to the allowlisted functions are evaluated.
  const input = expression.replaceAll('×', '*').replaceAll('÷', '/').replaceAll('−', '-').replaceAll('π', 'pi').replace(/\bln\s*\(/g, 'log(').replaceAll('**', '^');
  const { parse } = await import('mathjs/number');
  let value: unknown;
  try {
    const node = parse(input);
    node.traverse((part, _path, parent) => {
      if (part.type === 'ConstantNode' && 'value' in part && typeof part.value === 'number') return;
      if (part.type === 'ParenthesisNode') return;
      if (part.type === 'OperatorNode' && 'fn' in part && expressions.has(String(part.fn))) return;
      if (part.type === 'FunctionNode' && 'fn' in part && typeof part.fn === 'object' && part.fn !== null && 'name' in part.fn && functions.has(String(part.fn.name))) return;
      if (part.type === 'SymbolNode' && 'name' in part && (constants.has(String(part.name))
        || (parent?.type === 'FunctionNode' && 'fn' in parent && parent.fn === part && functions.has(String(part.name))))) return;
      fail();
    });
    value = node.compile().evaluate();
  } catch {
    return fail();
  }
  return typeof value === 'number' ? finite(value) : fail();
}
