import { useEffect } from 'react'
import { useSettings } from '../../lib/settings'

export function useTitle(title: string) {
  const { brand } = useSettings().settings
  useEffect(() => {
    document.title = `${title} | ${brand.name} admin`
  }, [title, brand.name])
}
