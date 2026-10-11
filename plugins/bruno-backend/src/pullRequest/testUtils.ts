export type Route = { status: number; body?: unknown };

export function fakeFetch(
  routes: Record<string, Route>,
  patterns: Array<[RegExp, Route]> = [],
) {
  return jest.fn(async (url: string, init?: RequestInit) => {
    const key = `${(init as RequestInit).method} ${url}`;
    const route = routes[key] ??
      patterns.find(([pattern]) => pattern.test(key))?.[1] ?? { status: 404 };
    return new Response(
      route.body === undefined ? null : JSON.stringify(route.body),
      { status: route.status },
    );
  });
}
