import type { ChatFile } from '../../api/ChatApi';
import type { TransferProgress } from '../../api/FileApi';
import FileIcon from '../common/FileIcon';
import IconButton from '../common/IconButton';
import { Progress } from '@/components/ui/progress';

export interface DownloadState extends TransferProgress { status: 'downloading' | 'complete' | 'failed'; error?: string; }
function formatSize(size: number): string {
  if (size < 1024) return `${size} B`;
  const units = ['KB', 'MB', 'GB', 'TB'];
  let value = size / 1024; let index = 0;
  while (value >= 1024 && index < units.length - 1) { value /= 1024; index++; }
  return `${value.toFixed(value >= 10 ? 0 : 1)} ${units[index]}`;
}

export function FileMessage({ file, state, onDownload }: { file: ChatFile; state?: DownloadState; onDownload: () => void }) {
  const downloading = state?.status === 'downloading';
  return <div className="chat-file-card">
    <FileIcon name={file.name} size={32} />
    <div className="chat-file-details"><strong title={`${file.name} (${file.mimeType})`}>{file.name}</strong>
      {downloading ? <><Progress value={state.percent ?? null} aria-label={`Đang tải ${file.name}`} /><small className="numeric" role="status">{state.percent === undefined ? `Đã tải ${formatSize(state.loaded)}` : `${state.percent}%`}{state.total ? `, ${formatSize(state.loaded)} / ${formatSize(state.total)}` : ''}</small></>
        : state?.status === 'complete' ? <small role="status">Đã tải xong</small>
        : state?.status === 'failed' ? <small className="form-error" role="alert">{state.error ?? 'Không tải được tệp.'}</small>
        : <small>{formatSize(file.size)}</small>}
    </div>
    <IconButton icon={state?.status === 'failed' ? 'refresh' : state?.status === 'complete' ? 'check' : 'download'} label={`Tải xuống ${file.name}`} hint={state?.status === 'failed' ? 'Thử lại' : 'Tải xuống'} className="text-primary-text" loading={downloading} disabled={downloading} onClick={onDownload} />
  </div>;
}

export function formatFileSize(size: number): string { return formatSize(size); }
