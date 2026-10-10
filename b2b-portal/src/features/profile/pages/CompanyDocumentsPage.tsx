import { ArrowLeft, Files } from 'lucide-react';
import { Link } from 'react-router-dom';

export function CompanyDocumentsPage() {
  return <>
    <div className="portal-page-heading">
      <div><p className="portal-eyebrow">Company account</p><h1>Company Documents</h1>
        <p className="portal-page-description">Manage your company's submitted documents.</p>
      </div>
    </div>
    <section className="company-profile-state" aria-labelledby="company-documents-unavailable">
      <Files size={32} aria-hidden="true" />
      <h2 id="company-documents-unavailable">Company documents are not available yet</h2>
      <p>Document access and uploads have not been enabled for your company portal. Contact your administrator for help with document submissions.</p>
      <Link to="/profile" className="company-profile-button secondary"><ArrowLeft size={16} aria-hidden="true" />Back to Company Profile</Link>
    </section>
  </>;
}
