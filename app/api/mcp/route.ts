import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { WebStandardStreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js';
import { z } from 'zod'; import { floor, record, trace } from '@/lib/store'; import { STAGES } from '@/lib/rules';
// Read only on purpose: an assistant can look things up, a person signs.
function server() {
  const s = new McpServer({ name: 'firstlight', version: '1.0.0' });
  const reply = (data: unknown) => ({ content: [{ type: 'text' as const, text: JSON.stringify(data) }] });
  const missing = (what: string) => ({ isError: true, content: [{ type: 'text' as const, text: `No record of ${what}.` }] });
  const annotations = { readOnlyHint: true, openWorldHint: false };
  s.registerTool('stopped_units', { description: 'List units on the build floor that are stopped, with the open problem for each.', annotations }, async () =>
    reply((await floor()).filter(u => u.problem).map(u => ({ serial: u.serial, family: u.family, stage: STAGES[u.stage], problem: u.problem, link: `/problems/${u.problem}` }))));
  s.registerTool('unit_record', { description: 'Read one unit by serial number: fitted parts against design, test results, open problems and what is missing from its data pack.', inputSchema: { serial: z.string().max(12) }, annotations }, async ({ serial }) => {
    const r = await record(serial); if (!r) return missing(`unit ${serial}`);
    return reply({ unit: { ...r.unit, stage: STAGES[r.unit.stage] }, match: r.match, pack: r.pack, missing: r.left, fitted: r.items, tests: r.tests.map(({ points, ...x }) => x), open: r.open.map(p => ({ id: p.id, kind: p.kind, data: p.data })), link: `/units/${serial}` });
  });
  s.registerTool('trace_lot', { description: 'Find every unit that contains parts from a supplier lot, including units already in orbit.', inputSchema: { lot: z.string().max(20) }, annotations }, async ({ lot }) => {
    const r = await trace(lot); if (!r) return missing(`lot ${lot}`);
    return reply({ lot: r.lot, units: r.units.map(u => ({ ...u, stage: STAGES[u.stage] })), link: `/lots/${lot}` });
  });
  return s;
}
async function handle(req: Request) {
  const transport = new WebStandardStreamableHTTPServerTransport({ sessionIdGenerator: undefined, enableJsonResponse: true });
  await server().connect(transport);
  return transport.handleRequest(req);
}
const no = () => Response.json({ jsonrpc: '2.0', error: { code: -32000, message: 'Use POST' }, id: null }, { status: 405, headers: { Allow: 'POST' } });
export { handle as POST, no as GET, no as DELETE };
