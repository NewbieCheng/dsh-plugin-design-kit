/**
 * Shared authenticated-JSON client for the workbench memory/knowledge plugins.
 *
 * The Host routes keep their existing `{ error: { code, message, action } }`
 * contract; this module only normalizes transport failures, abort/timeout, and
 * message fallbacks so every screen reports errors the same way. It never
 * retries, never changes the HTTP method or credentials mode.
 */

export class ApiError extends Error {
  status: number
  code: string | null
  action: string | null

  constructor(message: string, status: number, code?: string | null, action?: string | null) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code ?? null
    this.action = action ?? null
  }
}

export type ApiOptions = {
  method?: string
  body?: unknown
  signal?: AbortSignal
  timeoutMs?: number
}

export type ApiClientDefaults = {
  networkMessage?: string
  readFailedMessage?: string
  forbiddenMessage?: string
  notFoundMessage?: string
}

const DEFAULT_NETWORK = '无法连接到当前空间的服务，请确认官方 Host 仍在运行。'
const DEFAULT_READ_FAILED = '读取服务响应失败，请稍后重试。'
const DEFAULT_FORBIDDEN = '当前身份无权访问该数据。'
const DEFAULT_NOT_FOUND = '接口未挂载（404），请确认插件版本与工作台匹配。'

export function createApiClient(prefix: string, defaults: ApiClientDefaults = {}) {
  const networkMessage = defaults.networkMessage ?? DEFAULT_NETWORK
  const readFailedMessage = defaults.readFailedMessage ?? DEFAULT_READ_FAILED
  const forbiddenMessage = defaults.forbiddenMessage ?? DEFAULT_FORBIDDEN
  const notFoundMessage = defaults.notFoundMessage ?? DEFAULT_NOT_FOUND

  async function api<T = any>(path: string, options?: ApiOptions): Promise<T> {
    const hasBody = options?.body !== undefined
    const controller = new AbortController()
    let timedOut = false
    let timer: ReturnType<typeof setTimeout> | null = null
    const onAbort = () => {
      try { controller.abort() } catch { /* ignore */ }
    }
    if (options?.signal) {
      if (options.signal.aborted) onAbort()
      else options.signal.addEventListener('abort', onAbort, { once: true })
    }
    if (options?.timeoutMs && options.timeoutMs > 0) {
      timer = setTimeout(() => {
        timedOut = true
        try { controller.abort() } catch { /* ignore */ }
      }, options.timeoutMs)
    }
    try {
      let response: Response
      try {
        response = await fetch(`${prefix}${path}`, {
          method: options?.method ?? (hasBody ? 'POST' : 'GET'),
          credentials: 'same-origin',
          headers: hasBody ? { 'content-type': 'application/json' } : undefined,
          body: hasBody ? JSON.stringify(options?.body) : undefined,
          signal: controller.signal,
        })
      } catch {
        if (options?.signal?.aborted) throw new ApiError('请求已取消。', 0, 'ABORTED')
        if (timedOut) throw new ApiError('请求超时，请稍后重试。', 0, 'TIMEOUT')
        throw new ApiError(networkMessage, 0, 'NETWORK_ERROR')
      }
      let text = ''
      try {
        text = await response.text()
      } catch {
        if (options?.signal?.aborted) throw new ApiError('请求已取消。', 0, 'ABORTED')
        if (timedOut) throw new ApiError('请求超时，请稍后重试。', 0, 'TIMEOUT')
        throw new ApiError(readFailedMessage, 0, 'NETWORK_ERROR')
      }
      let payload: any = null
      if (text) {
        try { payload = JSON.parse(text) } catch { payload = null }
      }
      if (!response.ok) {
        const error = payload && typeof payload === 'object' ? payload.error : null
        const fallback =
          response.status === 401 ? '未授权或登录已失效，请重新连接当前空间。'
            : response.status === 403 ? forbiddenMessage
              : response.status === 404 ? notFoundMessage
                : response.status === 409 ? '数据已发生变化，请刷新后重试。'
                  : response.status === 413 ? '内容超过大小上限。'
                    : response.status === 423 ? '当前为只读模式，不能修改数据。'
                      : `请求失败（HTTP ${response.status}）`
        throw new ApiError(error?.message || fallback, response.status, error?.code, error?.action)
      }
      return payload as T
    } finally {
      if (timer) clearTimeout(timer)
      if (options?.signal) options.signal.removeEventListener('abort', onAbort)
    }
  }

  return api
}

export function isApiError(error: unknown): error is ApiError {
  return error instanceof ApiError
}

export function isAbortError(error: unknown): boolean {
  return error instanceof ApiError && error.code === 'ABORTED'
}

/** Every user-facing title for a known Host error code; unknown codes fall back to the server message. */
const ERROR_TITLES: Record<string, string> = {
  NETWORK_ERROR: '无法连接到当前空间的服务',
  TIMEOUT: '请求超时',
  ABORTED: '请求已取消',
  READ_ONLY: '当前为只读模式，不能修改数据',
  ROOT_LOCKED: '数据位置已由工作台启动配置锁定',
  SETTINGS_STORE_UNAVAILABLE: '无法保存设置：缺少可用的设置目录',
  LIBRARY_LOCKED: '知识库正被另一个实例写入，当前仅可阅读',
  DATA_ROOT_UNCONFIGURED: '尚未设置数据目录',
  DATA_ROOT_REQUIRED: '请填写数据目录的绝对路径',
  DATA_ROOT_NOT_ABSOLUTE: '数据目录必须是绝对路径',
  DATA_ROOT_UNSAFE: '该数据目录不可用',
  HASH_CONFLICT: '文件已被外部修改，请重新读取后再保存',
  NOT_INITIALIZED: '知识库尚未初始化',
  ROOT_MISSING: '知识库目录暂时离线',
  FORBIDDEN: '当前身份没有访问权限',
  UNAUTHENTICATED: '登录已失效，请重新连接当前空间',
  NOT_FOUND: '目标不存在或已被移动',
  INVALID_PATH: '路径无效',
  DOCUMENT_NOT_FOUND: '文档不存在或已被移动',
  DOCUMENT_TOO_LARGE: '文档超过大小上限',
  BODY_TOO_LARGE: '请求内容超过大小上限',
  ALREADY_EXISTS: '同名内容已存在',
  NOT_EDITABLE: '该文件类型不支持在面板内编辑',
  CONFIRM_REQUIRED: '该操作需要明确确认',
  UNSAFE_CONTENT: '内容包含不安全的元素，无法预览',
  OVERSIZED_ASSET: '图片超过大小上限',
  UNSUPPORTED_MEDIA_TYPE: '不支持预览该类型的文件',
  ASSET_NOT_FOUND: '图片不存在或已被移动',
  PATH_ESCAPE: '路径指向知识库之外，已拒绝访问',
  INVALID_INPUT: '提交的内容格式不正确',
  NOT_A_FILE: '目标不是文件',
  INVALID_NAME: '名称无效',
  INVALID_SUBDIRS: '目录选择无效',
  SETTINGS_WRITE_FAILED: '保存设置失败，请稍后重试',
  REBIND_FAILED: '切换数据目录失败，已保留原连接',
  INTERNAL_ERROR: '服务内部出错，请稍后重试',
}

/**
 * One consistent, user-facing description: no raw code, no stack, no request
 * body. The server's own Chinese message stays the most specific source when
 * the code has no catalogue title.
 */
export function describeWorkbenchError(error: unknown, fallback = '操作未完成，请稍后重试'): string {
  if (error instanceof ApiError) {
    const title = error.code ? ERROR_TITLES[error.code] : undefined
    return title ?? (error.message || fallback)
  }
  if (error instanceof Error) return error.message || fallback
  return fallback
}

export function errorCodeOf(error: unknown): string | null {
  return error instanceof ApiError ? error.code : null
}
