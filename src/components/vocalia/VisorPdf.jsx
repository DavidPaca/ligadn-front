import { useEffect, useMemo, useRef } from "react";
import { Alert, Button, Modal, Space } from "antd";
import { Download, Printer } from "lucide-react";

// Muestra un PDF (blob) dentro de la página, con botones para imprimir y descargar.
// Para la hoja de vocalía: imprimir a DOBLE CARA ("voltear por el borde largo")
// y en tamaño REAL (100 %), sin "ajustar a la página".
const VisorPdf = ({ open, blob, titulo, nombreArchivo = "documento.pdf", aviso, onClose }) => {
    const iframeRef = useRef(null);
    const url = useMemo(() => (blob ? URL.createObjectURL(blob) : null), [blob]);

    useEffect(() => () => { if (url) URL.revokeObjectURL(url); }, [url]);

    const imprimir = () => {
        try {
            iframeRef.current?.contentWindow?.focus();
            iframeRef.current?.contentWindow?.print();
        } catch {
            window.open(url, "_blank");
        }
    };

    const descargar = () => {
        const a = document.createElement("a");
        a.href = url;
        a.download = nombreArchivo;
        a.click();
    };

    return (
        <Modal
            open={open}
            title={titulo}
            onCancel={onClose}
            width="min(1000px, 96vw)"
            style={{ top: 16 }}
            destroyOnHidden
            footer={
                <Space>
                    <Button onClick={onClose}>Cerrar</Button>
                    <Button icon={<Download size={16} />} onClick={descargar} disabled={!url}>Descargar</Button>
                    <Button type="primary" icon={<Printer size={16} />} onClick={imprimir} disabled={!url}>Imprimir</Button>
                </Space>
            }
        >
            <Alert
                type="info"
                showIcon
                style={{ marginBottom: 12 }}
                title="Al imprimir: tamaño A4, escala 100 % (tamaño real) y a doble cara, volteando por el borde largo."
                description={aviso}
            />
            {url && (
                <iframe
                    ref={iframeRef}
                    title={titulo}
                    src={url}
                    style={{ width: "100%", height: "72vh", border: "1px solid #e2e8f0", borderRadius: 8 }}
                />
            )}
        </Modal>
    );
};

export default VisorPdf;
