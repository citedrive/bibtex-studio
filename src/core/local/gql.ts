export type LocalDocument = {
  body: string;
};

export function gql(strings: TemplateStringsArray, ...values: unknown[]): LocalDocument {
  const body = strings.reduce((result, part, index) => {
    const value = index < values.length ? String(values[index]) : "";
    return result + part + value;
  }, "");
  return { body };
}
