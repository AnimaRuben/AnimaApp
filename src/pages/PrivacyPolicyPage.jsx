import Layout from '../components/Layout'
import LegalPage from '../components/legal/LegalPage'
import { privacyPolicyTexts } from '../content/legalTexts'

export default function PrivacyPolicyPage() {
  return (
    <Layout title={privacyPolicyTexts.title}>
      <LegalPage doc={privacyPolicyTexts} />
    </Layout>
  )
}
