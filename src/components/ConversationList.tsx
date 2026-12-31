import React, { useEffect, useState } from 'react';
import type { ReportSession } from '../services/conversationService';
import { toast } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';
import './ConversationList.css';

interface Message {
  sender: string;
  content: string;
}

interface Conversation {
  _id: string;
  state: string;
  startedAt: string;
  messages: Message[];
}

const ConversationList: React.FC<{ session: ReportSession; onLogout: () => void }> = ({ session, onLogout }) => {
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [page, setPage] = useState(1);
  const limit = 5;
  const [total, setTotal] = useState(0);
  const [filterDate, setFilterDate] = useState('');
  const [loadingReport, setLoadingReport] = useState(false);
  const [reportFrom, setReportFrom] = useState('');
  const [reportTo, setReportTo] = useState('');
  const [reportDay, setReportDay] = useState('');
  const [readError, setReadError] = useState(false);

  useEffect(() => {
    let cancelled = false;
    let timer: number;
    let loading = false;
    async function update() {
      if (loading || cancelled) return;
      loading = true;
      window.clearTimeout(timer);
      try {
        const data = await session.conversations(page, limit, filterDate);
        if (cancelled) return;
        setReadError(false);
        setConversations(data.conversations);
        setTotal(data.total);
      } catch {
        if (cancelled) return;
        setConversations([]);
        setTotal(0);
        setReadError(true);
      } finally {
        loading = false;
        if (!cancelled) timer = window.setTimeout(update, 60000);
      }
    }
    update();
    window.addEventListener('focus', update);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      window.removeEventListener('focus', update);
    };
  }, [page, filterDate, session]);

  const handleDownloadReport = async () => {
    if (!reportFrom || !reportTo) {
      toast.warn('⚠️ Seleccioná "Desde" y "Hasta" para el ZIP.');
      return;
    }
    if (new Date(reportFrom) > new Date(reportTo)) {
      toast.error('❌ La fecha "Desde" no puede ser mayor a "Hasta".');
      return;
    }

    if (Date.parse(reportTo) - Date.parse(reportFrom) > 30 * 86400000) {
      toast.warn('El rango puede incluir hasta 31 días.');
      return;
    }
    try {
      setLoadingReport(true);
      await session.download(reportFrom, reportTo);
      toast.success('✅ ZIP de reportes descargado');
    } catch {
      toast.error('No se pudo descargar el reporte.');
    } finally {
      setLoadingReport(false);
    }
  };

  const handleDownloadSingleDayReport = async () => {
    if (!reportDay) {
      toast.warn('⚠️ Seleccioná una fecha para el XLSX.');
      return;
    }
    try {
      setLoadingReport(true);
      await session.download(reportDay);
      toast.success('✅ Reporte del día descargado');
    } catch {
      toast.error('No se pudo descargar el reporte.');
    } finally {
      setLoadingReport(false);
    }
  };

  // --- PANTALLA PRINCIPAL (DASHBOARD) ---
  return (
    <div style={styles.container}>
      <div style={styles.header}>
        <h2>📊 Panel de Reportes S9J</h2>
        <span style={styles.badge}>{total} conversaciones</span>
        <button type="button" onClick={onLogout} style={{ ...styles.btn, ...styles.btnSecondary }}>Cerrar sesión</button>
      </div>

      <div style={styles.dashboardGrid}>

        {/* Tarjeta de Filtros de Lista */}
        <div style={styles.card}>
          <h3 style={styles.cardTitle}>🔎 Buscar Conversaciones</h3>
          <div style={styles.inputGroup}>
            <input
              type="date"
              aria-label="Filtrar por fecha"
              value={filterDate}
              onChange={(e) => {
                setPage(1);
                setFilterDate(e.target.value);
              }}
              style={styles.input}
              disabled={loadingReport}
            />
            <button
              onClick={() => {
                setPage(1);
                setFilterDate('');
              }}
              disabled={!filterDate || loadingReport}
              style={{ ...styles.btn, ...styles.btnSecondary }}
            >
              Limpiar
            </button>
          </div>
        </div>

        {/* Tarjeta de Descarga Masiva (ZIP) */}
        <div style={styles.card}>
          <h3 style={styles.cardTitle}>📦 Exportar Rango (ZIP)</h3>
          <div style={styles.inputGroup}>
            <input
              type="date"
              aria-label="Desde"
              value={reportFrom}
              onChange={(e) => setReportFrom(e.target.value)}
              style={styles.input}
              disabled={loadingReport}
            />
            <span style={{color: '#666'}}>hasta</span>
            <input
              type="date"
              aria-label="Hasta"
              value={reportTo}
              onChange={(e) => setReportTo(e.target.value)}
              style={styles.input}
              disabled={loadingReport}
            />
          </div>
          <button
            onClick={handleDownloadReport}
            disabled={loadingReport || !reportFrom || !reportTo}
            style={{ ...styles.btn, ...styles.btnPrimary, width: '100%', marginTop: '10px' }}
          >
            {loadingReport ? 'Generando...' : '📥 Descargar ZIP'}
          </button>
        </div>

        {/* Tarjeta de Acciones Diarias */}
        <div style={styles.card}>
          <h3 style={styles.cardTitle}>📅 Acciones por Día (XLSX)</h3>
          <div style={styles.inputGroup}>
            <input
              type="date"
              aria-label="Fecha del reporte"
              value={reportDay}
              onChange={(e) => setReportDay(e.target.value)}
              disabled={loadingReport}
              style={{...styles.input, width: '100%'}}
            />
          </div>
          <div style={{ display: 'flex', gap: '10px', marginTop: '10px' }}>
            <button
              onClick={handleDownloadSingleDayReport}
              disabled={loadingReport || !reportDay}
              style={{ ...styles.btn, ...styles.btnPrimary, flex: 1 }}
            >
              {loadingReport ? '⌛' : '📥 XLSX'}
            </button>

          </div>
        </div>
      </div>

      {/* Lista de Conversaciones */}
      <div style={styles.chatContainer}>
        {readError ? (
          <p role="alert" style={styles.emptyState}>No se pudieron actualizar las conversaciones. Volveremos a intentar en un minuto.</p>
        ) : conversations.length === 0 ? (
          <div style={styles.emptyState}>No hay conversaciones para los filtros seleccionados.</div>
        ) : (
          <div style={styles.list}>
            {conversations.map((conv) => (
              <div key={conv._id} style={styles.chatCard}>
                <div style={styles.chatHeader}>
                  <span style={styles.statusBadge}>Estado: {conv.state}</span>
                  <span style={{ fontSize: '13px', color: '#666' }}>
                    📅 {new Date(conv.startedAt).toLocaleString()}
                  </span>
                </div>
                <div style={styles.messagesBox}>
                  {conv.messages.map((msg: Message, index: number) => (
                    <div key={index} style={{
                      ...styles.messageBubble,
                      alignSelf: msg.sender === 'user' ? 'flex-start' : 'flex-end',
                      backgroundColor: msg.sender === 'user' ? '#e9ecef' : '#d1e7dd',
                      borderBottomLeftRadius: msg.sender === 'user' ? '0' : '10px',
                      borderBottomRightRadius: msg.sender === 'user' ? '10px' : '0',
                    }}>
                      <div style={{ fontSize: '11px', fontWeight: 'bold', marginBottom: '4px', color: '#555' }}>
                        {msg.sender === 'user' ? '🧑 Cliente' : '🤖 Bot'}
                      </div>
                      <div>{msg.content}</div>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Paginación */}
      <div style={styles.pagination}>
        <button disabled={page <= 1} onClick={() => setPage(page - 1)} style={styles.pageBtn}>
          ⬅️ Anterior
        </button>
        <span style={{ fontWeight: 'bold', color: '#444' }}>Página {page}</span>
        <button disabled={page * limit >= total} onClick={() => setPage(page + 1)} style={styles.pageBtn}>
          Siguiente ➡️
        </button>
      </div>
    </div>
  );
};

// --- ESTILOS EN LÍNEA (Para mejorar el diseño sin tocar CSS externo) ---
const styles: { [key: string]: React.CSSProperties } = {





  container: { maxWidth: '1200px', margin: '0 auto', padding: '20px', fontFamily: 'system-ui, -apple-system, sans-serif' },
  header: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap', marginBottom: '20px', paddingBottom: '10px', borderBottom: '2px solid #eee' },
  badge: { backgroundColor: '#e9ecef', padding: '5px 12px', borderRadius: '20px', fontSize: '14px', fontWeight: 'bold', color: '#495057' },

  dashboardGrid: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(340px, 100%), 1fr))', gap: '20px', marginBottom: '30px' },
  card: { backgroundColor: 'white', padding: '20px', borderRadius: '10px', boxShadow: '0 2px 8px rgba(0,0,0,0.05)', border: '1px solid #eaeaea' },
  cardTitle: { margin: '0 0 15px 0', fontSize: '16px', color: '#333', borderBottom: '1px solid #eee', paddingBottom: '10px' },
  inputGroup: { display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' },
  input: { padding: '8px 12px', border: '1px solid #ccc', borderRadius: '6px', fontSize: '14px', flex: 1 },

  btn: { padding: '10px 15px', border: 'none', borderRadius: '6px', cursor: 'pointer', fontWeight: 'bold', fontSize: '14px', transition: 'opacity 0.2s' },
  btnPrimary: { backgroundColor: '#0d6efd', color: 'white' },

  btnSecondary: { backgroundColor: '#6c757d', color: 'white' },

  chatContainer: { backgroundColor: '#f8f9fa', borderRadius: '10px', padding: '20px', minHeight: '300px' },
  emptyState: { textAlign: 'center', color: '#6c757d', marginTop: '50px', fontStyle: 'italic' },
  list: { display: 'flex', flexDirection: 'column', gap: '20px' },

  chatCard: { backgroundColor: 'white', borderRadius: '10px', overflow: 'hidden', boxShadow: '0 2px 5px rgba(0,0,0,0.05)', border: '1px solid #e0e0e0' },
  chatHeader: { backgroundColor: '#f1f3f5', padding: '12px 20px', display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid #e0e0e0' },
  statusBadge: { backgroundColor: '#0d6efd', color: 'white', padding: '4px 10px', borderRadius: '12px', fontSize: '12px', fontWeight: 'bold' },

  messagesBox: { padding: '20px', display: 'flex', flexDirection: 'column', gap: '10px', maxHeight: '400px', overflowY: 'auto' },
  messageBubble: { padding: '10px 15px', borderRadius: '10px', maxWidth: '80%', fontSize: '14px', lineHeight: '1.4' },

  pagination: { display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '20px', marginTop: '30px' },
  pageBtn: { padding: '8px 16px', borderRadius: '20px', border: '1px solid #dee2e6', backgroundColor: 'white', cursor: 'pointer', fontWeight: 'bold' }
};

export default ConversationList;
