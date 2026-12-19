export default function LegalPage({ doc }) {
  return (
    <div className="legal-page">
      <nav className="legal-toc" aria-label="Índice del documento">
        <p className="eyebrow">Contenido</p>
        <ul>
          {doc.sections.map((section) => (
            <li key={section.id}>
              <a href={`#${section.id}`}>{section.title}</a>
            </li>
          ))}
        </ul>
      </nav>

      <section className="card legal-card">
        {doc.sections.map((section) => (
          <section key={section.id} id={section.id} className="legal-section">
            <h2 className="card-title">{section.title}</h2>
            {(section.paragraphs || []).map((paragraph, index) => (
              <p key={index} className="muted">{paragraph}</p>
            ))}
            {(section.items || []).length > 0 && (
              <ul className="legal-list">
                {section.items.map((item, index) => (
                  <li key={index} className="muted">{item}</li>
                ))}
              </ul>
            )}
          </section>
        ))}
      </section>
    </div>
  )
}
