import { Button, Result } from "antd";
import { useNavigate } from "react-router-dom";

function NoAutorizadoPage() {
    const navigate = useNavigate();
    return (
        <Result
            status="403"
            title="No tiene permiso"
            subTitle="Su rol no permite usar esta pantalla. Si cree que es un error, consulte al administrador del sistema."
            extra={<Button type="primary" onClick={() => navigate("/admin/dashboard")}>Ir al inicio</Button>}
        />
    );
}

export default NoAutorizadoPage;
