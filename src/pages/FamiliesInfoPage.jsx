import Layout from '../components/Layout'
import LegalPage from '../components/legal/LegalPage'
import { familiesTexts } from '../content/legalTexts'

export default function FamiliesInfoPage() {
  return (
    <Layout title={familiesTexts.title}>
      <LegalPage doc={familiesTexts} />
    </Layout>
  )
}
