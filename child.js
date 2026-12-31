// Inside every frame of the program: its server is the page around it.
window.EventSource = class {
  static CLOSED = 2; readyState = 1;
  constructor() { this.off = parent.GONG.listen(s => this.onmessage?.({data: s})); addEventListener('pagehide', () => this.off()); }
  close() { this.readyState = 2; this.off(); }
};
{
  const ask = window.fetch.bind(window), answer = (error, data = {}) => new Response(JSON.stringify(error ? {error} : data), {status: error ? 400 : 200});
  window.fetch = async (url, o = {}) => {
    if (url === '/do') return answer(parent.GONG.do(JSON.parse(o.body)));
    if (String(url).startsWith('/find')) return answer(null, []);
    return o.method === 'POST' ? answer('Свой файл можно поставить в самой программе') : ask(url, o);
  };
}
