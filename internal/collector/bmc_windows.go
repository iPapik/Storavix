package collector

import (
 "context"
 "os"
 "path/filepath"
 "time"
 "bytes"
 "github.com/iPapik/Storavix/internal/telemetry"
)
func ReadBMC() *telemetry.BMCReport {
 root:=os.Getenv("SystemRoot")
 if !filepath.IsAbs(root) {return bmcResult("wmi-ipmi","unavailable","Windows SystemRoot не найден")}
 ps:=filepath.Join(root,"System32","WindowsPowerShell","v1.0","powershell.exe")
 ctx,cancel:=context.WithTimeout(context.Background(),35*time.Second);defer cancel()
 // Read-only WMI enumeration. NumericSensor inherits Sensor. Query it once;
 // include discrete Sensor instances only when they report a state.
 script:=`$ErrorActionPreference='Stop'; [Console]::OutputEncoding=New-Object System.Text.UTF8Encoding($false); $rows=@(Get-WmiObject -Namespace root\hardware -Class NumericSensor | Select-Object -First 512 | ForEach-Object { [pscustomobject]@{Name= $(if($_.ElementName){$_.ElementName}elseif($_.Name){$_.Name}else{$_.DeviceID}); CurrentState=$_.CurrentState; Status=$_.Status; HealthState=$_.HealthState; OperationalStatus=@($_.OperationalStatus | Where-Object {$_ -ne $null}); BaseUnits=$_.BaseUnits; UnitModifier=$_.UnitModifier; RateUnits=$_.RateUnits; CurrentReading=$_.CurrentReading} }); try { $rows+=@(Get-WmiObject -Namespace root\hardware -Class Sensor | Where-Object {$_.__CLASS -eq 'Sensor' -and $_.CurrentState} | Select-Object -First 512 | ForEach-Object { [pscustomobject]@{Name=$(if($_.ElementName){$_.ElementName}elseif($_.Name){$_.Name}else{$_.DeviceID}); CurrentState=$_.CurrentState; Status=$_.Status; HealthState=$_.HealthState; OperationalStatus=@($_.OperationalStatus | Where-Object {$_ -ne $null})} }) } catch {}; ConvertTo-Json -InputObject @($rows | Select-Object -First 512) -Depth 4 -Compress`
 out,err:=runStorageCLI(ctx,ps,"-NoProfile","-NonInteractive","-Command",script)
 if err!=nil {if ctx.Err()!=nil{return bmcResult("wmi-ipmi","error","Тайм-аут IPMI WMI")};return bmcResult("wmi-ipmi","unavailable","IPMI WMI недоступен: проверьте драйвер Microsoft IPMI и namespace root\\hardware")}
 sensors,err:=parseWMISensors(bytes.TrimPrefix(bytes.TrimSpace(out),[]byte{0xef,0xbb,0xbf}))
 if err!=nil {return bmcResult("wmi-ipmi","error","Не удалось разобрать ответ IPMI WMI")}
 if len(sensors)==0 {return bmcResult("wmi-ipmi","unavailable","IPMI WMI не вернул датчики")}
 b:=bmcResult("wmi-ipmi","ok","");b.Sensors=sensors
 if len(sensors)==telemetry.MaxBMCSensors {b.Status="partial";b.Detail="Достигнут лимит датчиков"}
 return b
}
