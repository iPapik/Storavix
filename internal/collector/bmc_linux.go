package collector

import (
 "context"
 "encoding/json"
 "os"
 "path/filepath"
 "time"
 "github.com/iPapik/Storavix/internal/telemetry"
)
const bmcCache="/run/storavix-agent-storage/bmc.json"
func readLocalBMC() *telemetry.BMCReport {
 var tool string
 for _,path:=range []string{"/usr/bin/ipmitool","/usr/sbin/ipmitool","/usr/local/bin/ipmitool","/usr/local/sbin/ipmitool"} {if isTool(path){tool=path;break}}
 if tool=="" {return bmcResult("ipmitool","unavailable","Установите ipmitool для локального IPMI")}
 ctx,cancel:=context.WithTimeout(context.Background(),35*time.Second);defer cancel()
 out,err:=runStorageCLI(ctx,tool,"-I","open","sdr","elist")
 sensors:=parseIPMISensors(out)
 if len(sensors)==0 {
  if ctx.Err()!=nil {return bmcResult("ipmitool","error","Тайм-аут локального IPMI")}
  return bmcResult("ipmitool","unavailable","Нет доступных датчиков: проверьте /dev/ipmi0 и драйвер OpenIPMI")
 }
 b:=bmcResult("ipmitool","ok","");b.Sensors=sensors
 if err!=nil || len(sensors)==telemetry.MaxBMCSensors {b.Status="partial";b.Detail="Получены частичные данные IPMI"}
 return b
}
func ExportBMC() error {
 b,err:=json.Marshal(readLocalBMC());if err!=nil{return err}
 f,err:=os.CreateTemp(filepath.Dir(bmcCache),"bmc-*");if err!=nil{return err}
 defer os.Remove(f.Name())
 if _,err=f.Write(b);err==nil{err=f.Chmod(0640)}
 if closeErr:=f.Close();err==nil{err=closeErr}
 if err!=nil{return err}
 return os.Rename(f.Name(),bmcCache)
}
func ReadBMC() *telemetry.BMCReport {
 // Do not elevate the network-facing agent. The existing root oneshot writes a
 // read-only cache, accessible to the service group.
 raw,err:=os.ReadFile(bmcCache)
 if err!=nil{return bmcResult("ipmitool","unavailable","Ожидание локального опроса IPMI службой storavix-agent-storage")}
 var b telemetry.BMCReport
 if json.Unmarshal(raw,&b)!=nil || b.Validate()!=nil {return bmcResult("ipmitool","error","Некорректный локальный кэш IPMI")}
 if time.Since(b.CollectedAt)>5*time.Minute {return bmcResult("ipmitool","error","Локальный кэш IPMI устарел")}
 return &b
}
