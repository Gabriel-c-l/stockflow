import { useState } from 'react';
import { Card } from '../../components/ui/Card';
import { Icon } from '../../components/ui/Icon';
import { PageHeader } from '../../components/ui/PageHeader';
import { useI18n, translate } from '../../lib/i18n';
import { usePreferences } from '../../lib/preferences';

const faqs = [
  { q: 'Como cadastrar um produto?', a: 'Acesse Inventário, selecione Novo produto e informe SKU, nome, preço e os dados de estoque. Categoria, localização e descrição são opcionais.' },
  { q: 'Como registrar uma entrada ou saída?', a: 'Abra Movimentações de estoque, clique em Nova movimentação, escolha o produto, o tipo e a quantidade. O saldo é atualizado após o registro.' },
  { q: 'Como funcionam os alertas de estoque baixo?', a: 'O StockFlow compara a quantidade atual com o estoque mínimo definido no cadastro do produto. Produtos abaixo desse limite aparecem nos avisos e indicadores.' },
  { q: 'Como alterar idioma ou tema?', a: 'Acesse Configurações e escolha Português ou English, além do tema claro ou escuro. A preferência é aplicada à interface.' },
  { q: 'Quem pode gerenciar usuários e relatórios?', a: 'As permissões dependem do perfil de acesso. Administradores gerenciam usuários e configurações; os demais perfis têm acesso conforme suas permissões.' },
  { q: 'Posso recuperar uma movimentação excluída?', a: 'As movimentações registradas compõem o histórico do estoque. Se houver divergência, procure o administrador responsável antes de realizar um ajuste.' },
];

export function HelpSupportPage() {
  const { language } = useI18n();
  const preferences = usePreferences();
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const t = (value: string) => translate(value, language);
  const isEnglish = language === 'en';
  return <div className="page-stack help-support-page">
    <PageHeader eyebrow="CENTRAL DE AJUDA" title="Ajuda e suporte" description="Encontre orientações para usar o StockFlow e informações sobre o sistema." />

    <Card className="help-hero-card">
      <div className="help-hero-icon"><Icon name="help" size={24}/></div>
      <div className="help-hero-copy"><span className="help-status-pill"><span/> {t('Central de ajuda')}</span><h2>{t('Como podemos ajudar?')}</h2><p>{t('Consulte as respostas rápidas ou use os canais de contato de demonstração abaixo.')}</p></div>
    </Card>

    <div className="help-support-grid">
      <Card className="help-contact-card">
        <div className="help-card-heading"><span className="help-card-icon"><Icon name="users" size={18}/></span><div><h3>{t('Contato de suporte')}</h3><p>{t('Canal demonstrativo para este projeto acadêmico.')}</p></div></div>
        <div className="help-contact-detail"><span>{t('Telefone demo')}</span><strong>+55 (11) 4000-1234</strong><small>{t('Número fictício — não recebe chamadas.')}</small></div>
        <div className="help-contact-detail"><span>{t('E-mail de suporte demo')}</span><strong>suporte@stockflow.demo</strong><small>{t('Endereço ilustrativo — não recebe mensagens.')}</small></div>
        <div className="help-contact-note"><Icon name="help" size={15}/><span>{t('Os canais acima são dados de demonstração e não representam um atendimento real.')}</span></div>
      </Card>

      <Card className="help-system-card">
        <div className="help-card-heading"><span className="help-card-icon"><Icon name="activity" size={18}/></span><div><h3>{t('Informações do sistema')}</h3><p>{t('Identificação desta instalação.')}</p></div></div>
        <div className="help-version-row"><span>{t('Produto')}</span><strong>StockFlow</strong></div>
        <div className="help-version-row"><span>{t('Versão do site')}</span><strong>0.1.0</strong></div>
        <div className="help-version-row"><span>{t('Tipo de ambiente')}</span><strong>{t('Demonstração acadêmica')}</strong></div>
        <div className="help-version-row"><span>{t('Idioma atual')}</span><strong>{isEnglish ? 'English' : 'Português (Brasil)'}</strong></div>
        <div className="help-version-row"><span>{t('Tema atual')}</span><strong>{preferences.theme === 'dark' ? t('Escuro') : t('Claro')}</strong></div>
      </Card>
    </div>

    <Card className="help-faq-card">
      <div className="help-section-heading"><div><span className="page-eyebrow">FAQ</span><h2>{t('Perguntas frequentes')}</h2><p>{t('Respostas para as dúvidas mais comuns sobre o uso do StockFlow.')}</p></div><span className="help-faq-count">{faqs.length} {t('tópicos')}</span></div>
      <div className="help-faq-list">{faqs.map((faq, index) => <section className={`help-faq-item ${openFaq === index ? 'is-open' : ''}`} key={faq.q}>
        <button type="button" className="help-faq-question" aria-expanded={openFaq === index} onClick={() => setOpenFaq(openFaq === index ? null : index)}><span>{t(faq.q)}</span><Icon name="chevron-down" size={17}/></button>
        {openFaq === index && <p className="help-faq-answer">{t(faq.a)}</p>}
      </section>)}</div>
    </Card>

    <div className="help-bottom-note"><Icon name="help" size={16}/><span>{t('O StockFlow é um projeto acadêmico. Os contatos e informações de suporte desta tela são demonstrativos.')}</span></div>
  </div>;
}
