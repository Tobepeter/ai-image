import { useNavigate, useParams, useSearchParams } from 'react-router'

// 页面顶层标签记在路径里：/editing/playground；默认标签不写进地址
export function useTab(defaultTab: string) {
  const params = useParams()
  const navigate = useNavigate()
  const tab = params.tab ?? defaultTab
  const setTab = (next: string) => navigate(next === defaultTab ? `/${params.page}` : `/${params.page}/${next}`)
  return [tab, setTab] as const
}

// 标签内的状态（子标签、用例、参数）记在 query 里；默认值不写进地址，换值不进历史
export function useQuery(key: string, defaultValue: string) {
  const [search, setSearch] = useSearchParams()
  const value = search.get(key) ?? defaultValue
  const setValue = (next: string) =>
    setSearch(
      prev => {
        if (next === defaultValue) prev.delete(key)
        else prev.set(key, next)
        return prev
      },
      { replace: true }
    )
  return [value, setValue] as const
}
