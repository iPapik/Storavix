package collector

import (
 "testing"
)
func TestIPMISensors(t *testing.T) {
 raw:=[]byte("CPU1 Temp | 01h | ok | 3.1 | 42 degrees C\nFAN1 | 02h | ok | 7.1 | 4800 RPM\nPSU1 | 03h | ok | 10.1 | Power Supply failure detected\n12V | 04h | nc | 7.1 | 11.5 Volts\nAbsent | 05h | ns | 7.2 | No Reading\n")
 s:=parseIPMISensors(raw)
 if len(s)!=5 || s[0].Kind!="temperature" || s[0].Value==nil || *s[0].Value!=42 || s[1].Kind!="fan" || s[2].Health!="critical" || s[3].Health!="warning" || s[4].Value!=nil || s[4].Health!="unknown" {t.Fatalf("bad IPMI sensors: %+v",s)}
}
func TestWMISensors(t *testing.T) {
 s,err:=parseWMISensors([]byte(`[{"Name":"CPU","CurrentState":"Normal","BaseUnits":2,"UnitModifier":-1,"CurrentReading":425},{"Name":"FAN","HealthState":20,"BaseUnits":19,"CurrentReading":0},{"Name":"Absent","CurrentState":"Unknown","CurrentReading":0,"BaseUnits":2},{"Name":"12V","Status":"OK","BaseUnits":5,"UnitModifier":-3,"CurrentReading":12025},{"Name":"PSU","CurrentState":"Critical"}]`))
 if err!=nil || len(s)!=5 || s[0].Value==nil || *s[0].Value!=42.5 || s[1].Health!="critical" || s[1].Value==nil || *s[1].Value!=0 || s[2].Value!=nil || s[3].Value==nil || *s[3].Value!=12.025 || s[4].Health!="critical" {t.Fatalf("bad WMI sensors %v: %+v",err,s)}
}
