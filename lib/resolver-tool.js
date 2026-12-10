/**
 * 注册模型可调用的 resolve_subagent_route 工具。
 *
 * 目的：把「模糊描述」（模型显示名、模型 id 片段、provider 名）解析成会话允许列表里的
 * 精确 (provider, model)，避免模型从显示名（如 [GPT]-gpt-6.2-astra）推断 provider，
 * 从而产出 { provider: "GPT" } 这类不存在的路由被授权校验拒绝。
 *
 * 不依赖 @deepseek-ai/* 包：直接构造框架 tools.register() 接受的 ToolDefinition
 * （JSON Schema 参数 + output.schema/render + execute）。
 */
import { formatResolution } from './route-resolver.js'

export const RESOLVER_TOOL_NAME = 'resolve_subagent_route'

/** 该工具的描述（模型可见）。 */
export const RESOLVER_TOOL_DESCRIPTION = 'Resolve a fuzzy subagent model description (display name, model-id fragment, provider name, or "provider/model") into exact authorized routes for this Session. '
  + 'Call it BEFORE subagent()/subagent_fork() whenever the model id looks like a display name (for example "[GPT]-gpt-6.2-astra"), because the brackets are NOT a provider id. '
  + 'Returns the exact provider/model pairs that the current Session allows, or lists all saved routes when nothing matches.'

/**
 * 在给定 context 上注册解析工具。
 * @param {object} ctx cordis context（需要 tools 服务）
 * @param {() => ReadonlyArray<{provider: string, model: string}>} getRoutes 读取当前已保存的路由
 * @returns {(() => void) | null} 注销函数；tools 服务不可用时返回 null
 */
export function registerResolverTool(ctx, getRoutes) {
  const tools = typeof ctx?.get === 'function' ? ctx.get('tools') : undefined
  if (tools === undefined || typeof tools.register !== 'function') return null
  const definition = {
    name: RESOLVER_TOOL_NAME,
    description: RESOLVER_TOOL_DESCRIPTION,
    parameters: {
      type: 'object',
      properties: {
        query: {
          type: 'string',
          description: 'Fuzzy description of the wanted child model: display name (e.g. "[GPT]-gpt-6.2-astra"), model-id fragment (e.g. "gpt-6.2-astra", "opus", "kimi"), provider id, or "provider/model".',
        },
        limit: {
          type: 'integer',
          description: 'Maximum number of candidates to return (1-20, default 5).',
        },
      },
      required: ['query'],
    },
    output: {
      schema: { type: 'string' },
      render(_args, result) {
        return [{ type: 'text', text: typeof result === 'string' ? result : String(result) }]
      },
    },
    isConcurrencySafe: () => true,
    async execute(args) {
      const query = args && typeof args.query === 'string' ? args.query : ''
      const limit = args && Number.isInteger(args.limit) ? args.limit : 5
      let routes = []
      try {
        routes = getRoutes() ?? []
      } catch {
        routes = []
      }
      return formatResolution(routes, query, limit)
    },
  }
  const dispose = tools.register(definition)
  return typeof dispose === 'function' ? dispose : null
}

export default { registerResolverTool, RESOLVER_TOOL_NAME, RESOLVER_TOOL_DESCRIPTION }
