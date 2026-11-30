# BMC / IPMI — локальный аппаратный мониторинг

Агент автоматически опрашивает доступные датчики локального BMC. Не требуется указывать IP-адрес, имя пользователя или пароль BMC. Используются только операции чтения; никаких команд питания, изменения вентиляторов, порогов или прошивок.

## Windows
В PowerShell от администратора проверьте:
```powershell
Get-WmiObject -Namespace root\hardware -Class NumericSensor | Select-Object Name,CurrentReading,BaseUnits,UnitModifier,CurrentState
Get-WmiObject -Namespace root\hardware -Class Sensor | Select-Object Name,CurrentState,HealthState
```
Требуется установленный Microsoft IPMI provider/driver и поддерживаемый локальный BMC. Если классы отсутствуют или возвращают пустой список, это не означает исправность BMC. На некоторых серверах и версиях Windows доступ ограничен производителем или прошивкой. Актуальный агент работает под LocalSystem как прежде.

## Linux (Ubuntu/Debian)
```bash
sudo apt install ipmitool
sudo modprobe ipmi_si
sudo modprobe ipmi_devintf
sudo ipmitool -I open sdr elist
sudo systemctl start storavix-agent-storage.service
```
На других дистрибутивах установите ipmitool из штатного репозитория. Драйвер зависит от аппаратной платформы. Существующая root-служба аппаратного опроса пишет /run/storavix-agent-storage/bmc.json, основной агент остаётся непривилегированным. Доступ к BMC из сети не требуется.

## Веб-интерфейс
Сервера → карточка сервера → Аппаратное состояние · BMC / IPMI. Категории: температура, вентиляторы, питание, напряжение, ток, процессоры, память, корпус и прочие доступные датчики. Статус и значения берутся у источника; неизвестные показания не заменяются нулём. BMC опрашивается независимо от heartbeat, устаревшие данные не участвуют в оценке состояния сервера. Для Linux кэш обновляется аппаратной службой, опрос агентом — приблизительно каждые две минуты. Отображается актуальный снимок, не история показаний. Новые BMC-алерты SMTP/Telegram и SEL/Redfish не включены в этот релиз.

Виртуальная машина обычно не видит физический BMC гипервизора; установите агент на физическом хосте. При выключенной ОС агент не работает: для круглосуточного внеполосного контроля нужен отдельный сетевой IPMI/Redfish опрос.

Документация: https://learn.microsoft.com/en-us/previous-versions/windows/desktop/ipmiprv/ipmi-provider и https://manpages.debian.org/trixie/ipmitool/ipmitool.1.en.html
