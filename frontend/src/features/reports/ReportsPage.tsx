import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { Icon } from '../../components/ui/Icon';
import { PageHeader } from '../../components/ui/PageHeader';
import { StatCard } from '../../components/ui/StatCard';
import { stockflowApi } from '../../lib/stockflow-api';
import { formatDate, formatDateTime } from '../../lib/format';
import { TranslateTree, UserText } from '../../lib/i18n';
import type { CreateReportInput, Product, ReportDetail, ReportListItem, ReportType, StockMovementType } from '../../lib/types';
import { buildReportCsv, getReportProducts, isValidReportDateRange, reportTypeLabel } from '../../lib/reports-utils';

const toLocalDateInput = (date: Date) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};
const today = () => toLocalDateInput(new Date());
const thirtyDaysAgo = () => toLocalDateInput(new Date(Date.now() - 29 * 24 * 60 * 60 * 1000));

function downloadReport(report: ReportDetail) {
  const csv = buildReportCsv(report);
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8;' }));
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `stockflow-${report.type.toLowerCase()}-${report.generatedAt.slice(0, 10)}.csv`;
  anchor.style.display = 'none';
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function ReportsPage() {
  const [reports, setReports] = useState<ReportListItem[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [activeProductCount, setActiveProductCount] = useState(0);
  const [selectedReport, setSelectedReport] = useState<ReportDetail | null>(null);
  const [type, setType] = useState<ReportType>('INVENTORY_OVERVIEW');
  const [dateFrom, setDateFrom] = useState(thirtyDaysAgo);
  const [dateTo, setDateTo] = useState(today);
  const [productId, setProductId] = useState('ALL');
  const [movementType, setMovementType] = useState<'ALL' | StockMovementType>('ALL');
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [openingId, setOpeningId] = useState('');
  const [error, setError] = useState('');
  const [formError, setFormError] = useState('');

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const [reportRows, firstProductPage] = await Promise.all([
        stockflowApi.listReports(),
        stockflowApi.listProducts({ status: 'active', page: 1, pageSize: 100 }),
      ]);
      const allProducts = [...firstProductPage.items];
      for (let page = 2; page <= firstProductPage.pagination.totalPages; page += 1) {
        const nextPage = await stockflowApi.listProducts({ status: 'active', page, pageSize: 100 });
        allProducts.push(...nextPage.items);
      }
      setReports(reportRows);
      setProducts(allProducts);
      setActiveProductCount(firstProductPage.pagination.total);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível carregar os relatórios.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { void load(); }, []);

  const movementCount = useMemo(
    () => reports.reduce((sum, item) => sum + item._count.movements, 0),
    [reports],
  );

  const handleGenerate = async (event: FormEvent) => {
    event.preventDefault();
    setFormError('');
    if (type === 'MOVEMENT_HISTORY' && !isValidReportDateRange(dateFrom, dateTo)) {
      setFormError('A data inicial deve ser anterior ou igual à data final.');
      return;
    }
    const input: CreateReportInput = {
      type,
      ...(type === 'MOVEMENT_HISTORY' ? {
        dateFrom,
        dateTo,
        timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC',
        ...(productId !== 'ALL' ? { productId } : {}),
        ...(movementType !== 'ALL' ? { movementType } : {}),
      } : {}),
    };

    setGenerating(true);
    try {
      const created = await stockflowApi.generateReport(input);
      const detailed = await stockflowApi.getReport(created.id);
      setSelectedReport(detailed);
      await load();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Não foi possível gerar o relatório.');
    } finally {
      setGenerating(false);
    }
  };

  const openReport = async (id: string) => {
    setOpeningId(id);
    setError('');
    try {
      setSelectedReport(await stockflowApi.getReport(id));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível abrir o relatório.');
    } finally {
      setOpeningId('');
    }
  };

  const summary = selectedReport?.details.summary;
  const isMovementReport = selectedReport?.type === 'MOVEMENT_HISTORY';
  const isInventoryReport = selectedReport?.type === 'INVENTORY_OVERVIEW';
  const detailProducts = selectedReport ? getReportProducts(selectedReport) : [];
  const detailMovements = selectedReport?.details.movements ?? [];

  return <TranslateTree>
    <div className="page-stack reports-page">
      <PageHeader
        eyebrow="WORKSPACE / REPORTS"
        title="Relatórios"
        description="Gere e consulte relatórios de inventário e movimentações do StockFlow."
        actions={<Button variant="secondary" onClick={() => void load()} disabled={loading} leadingIcon={<Icon name="activity" size={15} />}>Atualizar</Button>}
      />

      <div className="stats-grid reports-stats">
        <StatCard label="Relatórios gerados" value={String(reports.length)} detail="Últimos 50 relatórios" icon={<Icon name="command" size={16} />} tone="blue" />
        <StatCard label="Movimentações vinculadas" value={String(movementCount)} detail="Registros associados aos relatórios" icon={<Icon name="activity" size={16} />} tone="green" />
        <StatCard label="Produtos ativos" value={String(activeProductCount)} detail="Disponíveis para consulta" icon={<Icon name="package" size={16} />} tone="violet" />
      </div>

      <Card className="reports-builder">
        <div className="reports-section-heading">
          <div>
            <span className="page-eyebrow">GERAÇÃO</span>
            <h2>Novo relatório</h2>
            <p>Escolha o tipo de relatório e gere um retrato persistido dos dados atuais.</p>
          </div>
          <span className="reports-section-icon"><Icon name="command" size={20} /></span>
        </div>

        <form className="reports-form" onSubmit={handleGenerate}>
          <label className="reports-field">
            <span>Tipo de relatório</span>
            <select value={type} onChange={(event) => setType(event.target.value as ReportType)}>
              <option value="INVENTORY_OVERVIEW">Posição atual do estoque</option>
              <option value="MOVEMENT_HISTORY">Histórico de movimentações</option>
              <option value="LOW_STOCK">Produtos com estoque baixo</option>
            </select>
          </label>

          {type === 'MOVEMENT_HISTORY' && <>
            <label className="reports-field">
              <span>Data inicial</span>
              <input type="date" value={dateFrom} max={dateTo} onChange={(event) => setDateFrom(event.target.value)} />
            </label>
            <label className="reports-field">
              <span>Data final</span>
              <input type="date" value={dateTo} min={dateFrom} onChange={(event) => setDateTo(event.target.value)} />
            </label>
            <label className="reports-field">
              <span>Produto</span>
              <select value={productId} onChange={(event) => setProductId(event.target.value)}>
                <option value="ALL">Todos os produtos</option>
                {products.map((product) => <option key={product.id} value={product.id} data-i18n-ignore="true">{product.name} · {product.sku}</option>)}
              </select>
            </label>
            <label className="reports-field">
              <span>Tipo de movimentação</span>
              <select value={movementType} onChange={(event) => setMovementType(event.target.value as typeof movementType)}>
                <option value="ALL">Entradas e saídas</option>
                <option value="ENTRY">Somente entradas</option>
                <option value="EXIT">Somente saídas</option>
              </select>
            </label>
          </>}

          <div className="reports-form-action">
            <Button type="submit" disabled={generating || loading} leadingIcon={<Icon name="plus" size={15} />}>
              {generating ? 'Gerando relatório...' : 'Gerar relatório'}
            </Button>
          </div>
        </form>
        {formError && <div className="reports-alert" role="alert">{formError}</div>}
      </Card>

      {error && <div className="reports-alert" role="alert">{error}</div>}

      <div className="reports-content-grid">
        <Card className="reports-list-card">
          <div className="reports-section-heading reports-list-heading">
            <div><h2>Relatórios recentes</h2><p>Os últimos 50 relatórios salvos no banco de dados.</p></div>
            <span className="reports-count">{reports.length}</span>
          </div>
          {loading ? <div className="reports-empty"><span>Carregando relatórios...</span></div>
            : reports.length === 0 ? <div className="reports-empty"><Icon name="command" size={28} /><strong>Nenhum relatório gerado</strong><span>Gere um relatório acima para registrar a primeira análise do estoque.</span></div>
            : <div className="reports-history">
              {reports.map((report) => <button key={report.id} type="button" className={`reports-history-item ${selectedReport?.id === report.id ? 'is-selected' : ''}`} onClick={() => void openReport(report.id)} disabled={openingId === report.id}>
                <span className="reports-history-icon"><Icon name={report.type === 'MOVEMENT_HISTORY' ? 'activity' : report.type === 'LOW_STOCK' ? 'alert' : 'package'} size={17} /></span>
                <span className="reports-history-copy">
                  <strong>{reportTypeLabel(report.type)}</strong>
                  <small>{formatDateTime(report.generatedAt)} · {report._count.movements} movimentações vinculadas</small>
                  <small>Gerado por: <UserText>{report.generatedBy?.name ?? 'Usuário removido'}</UserText></small>
                </span>
                <Icon name="arrow-right" size={15} />
              </button>)}
            </div>}
        </Card>

        <Card className="reports-detail-card">
          {!selectedReport ? <div className="reports-empty reports-detail-empty"><Icon name="boxes" size={28} /><strong>Selecione um relatório</strong><span>Os detalhes e os dados registrados aparecerão aqui.</span></div>
            : <div className="reports-detail">
              <div className="reports-section-heading">
                <div>
                  <span className="page-eyebrow">RELATÓRIO SALVO</span>
                  <h2>{reportTypeLabel(selectedReport.type)}</h2>
                  <p>Gerado em {formatDateTime(selectedReport.generatedAt)}</p>
                </div>
                <Button size="sm" variant="secondary" onClick={() => downloadReport(selectedReport)} leadingIcon={<Icon name="arrow-down-right" size={14} />}>Exportar CSV</Button>
              </div>

              {summary && <div className="reports-summary-grid">
                {isMovementReport ? <>
                  <div><small>Total de movimentações</small><strong>{summary.totalMovements ?? 0}</strong></div>
                  <div><small>Unidades recebidas</small><strong>{summary.unitsReceived ?? 0}</strong></div>
                  <div><small>Unidades retiradas</small><strong>{summary.unitsWithdrawn ?? 0}</strong></div>
                </> : isInventoryReport ? <>
                  <div><small>Produtos ativos</small><strong>{summary.totalProducts ?? 0}</strong></div>
                  <div><small>Unidades em estoque</small><strong>{summary.totalUnits ?? 0}</strong></div>
                  <div><small>Estoque baixo / zerado</small><strong>{Number(summary.lowStockProducts ?? 0) + Number(summary.outOfStockProducts ?? 0)}</strong></div>
                </> : <>
                  <div><small>Estoque baixo</small><strong>{summary.lowStockProducts ?? 0}</strong></div>
                  <div><small>Sem estoque</small><strong>{summary.outOfStockProducts ?? 0}</strong></div>
                  <div><small>Produtos listados</small><strong>{detailProducts.length}</strong></div>
                </>}
              </div>}

              {isMovementReport && selectedReport.details.filters && <p className="reports-filter-note">
                Período: {formatDate(selectedReport.details.filters.dateFrom)} até {formatDate(selectedReport.details.filters.dateTo)}
                {selectedReport.details.filters.timeZone ? ` · ${selectedReport.details.filters.timeZone}` : ''}
                {selectedReport.details.filters.movementType ? ` · ${selectedReport.details.filters.movementType === 'ENTRY' ? 'Entradas' : 'Saídas'}` : ''}
                {selectedReport.details.summary.truncated ? ' · Exibição limitada aos primeiros 1.000 registros.' : ''}
              </p>}

              {isMovementReport && <div className="table-wrap reports-table-wrap">
                <table className="data-table reports-table">
                  <thead><tr><th>DATA</th><th>TIPO</th><th>PRODUTO</th><th>QUANTIDADE</th><th>ORIGEM / DESTINO</th></tr></thead>
                  <tbody>{detailMovements.map((movement) => <tr key={movement.id}>
                    <td>{formatDateTime(movement.createdAt)}</td>
                    <td><span className={`reports-movement-type ${movement.type === 'ENTRY' ? 'is-entry' : 'is-exit'}`}>{movement.type === 'ENTRY' ? 'Entrada' : 'Saída'}</span></td>
                    <td><div className="reports-product-cell"><UserText as="strong">{movement.product.name}</UserText><small>{movement.product.sku}</small></div></td>
                    <td>{movement.quantity} {movement.product.unit}</td>
                    <td><UserText>{movement.type === 'ENTRY' ? movement.supplier ?? '—' : movement.recipient ?? '—'}</UserText></td>
                  </tr>)}</tbody>
                </table>
                {detailMovements.length === 0 && <div className="reports-no-rows">Nenhuma movimentação encontrada para os filtros selecionados.</div>}
              </div>}

              {!isMovementReport && <div className="table-wrap reports-table-wrap">
                <table className="data-table reports-table">
                  <thead><tr><th>SKU</th><th>PRODUTO</th><th>CATEGORIA</th><th>QUANTIDADE</th><th>MÍNIMO</th><th>SITUAÇÃO</th></tr></thead>
                  <tbody>{detailProducts.map((product) => <tr key={product.id}>
                    <td>{product.sku}</td>
                    <td><UserText>{product.name}</UserText></td>
                    <td><UserText>{product.category ?? '—'}</UserText></td>
                    <td>{product.quantity} {product.unit}</td>
                    <td>{product.minStock}</td>
                    <td><span className={`reports-status ${product.status === 'OUT_OF_STOCK' ? 'is-danger' : product.status === 'LOW_STOCK' || selectedReport.type === 'LOW_STOCK' ? 'is-warning' : 'is-success'}`}>{product.status === 'OUT_OF_STOCK' ? 'Sem estoque' : product.status === 'LOW_STOCK' || selectedReport.type === 'LOW_STOCK' ? 'Estoque baixo' : 'Normal'}</span></td>
                  </tr>)}</tbody>
                </table>
                {detailProducts.length === 0 && <div className="reports-no-rows">Nenhum produto corresponde a este relatório.</div>}
              </div>}
            </div>}
        </Card>
      </div>
    </div>
  </TranslateTree>;
}
