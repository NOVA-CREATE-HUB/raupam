import { Download } from 'lucide-react'
import { useState } from 'react'
import { Button } from '../../components/ui/Button'
import { useToast } from '../../lib/toast'
import { downloadCsv } from './data'

export function ExportButton({ path, name }: { path: string; name: string }) {
  const toast = useToast()
  const [busy, setBusy] = useState(false)
  return (
    <Button
      variant="outline"
      busy={busy}
      onClick={async () => {
        setBusy(true)
        try {
          await downloadCsv(path, name)
        } catch (error) {
          toast((error as Error).message, 'error')
        } finally {
          setBusy(false)
        }
      }}
    >
      {!busy && <Download size={16} />}
      Export CSV
    </Button>
  )
}
