package telemetry

import (
 "math"
 "testing"
 "time"
)
func TestBMCValidation(t *testing.T){
 b:=BMCReport{Source:"ipmitool",Status:"ok",CollectedAt:time.Now(),Sensors:[]BMCSensor{{Name:"Fan1",Kind:"fan",Health:"unknown"}}}
 if err:=b.Validate();err!=nil{t.Fatal(err)}
 x:=math.NaN();b.Sensors[0].Value=&x
 if b.Validate()==nil{t.Fatal("NaN accepted")}
 b.Sensors[0].Value=nil;b.Sensors[0].Health="invalid"
 if b.Validate()==nil{t.Fatal("invalid health accepted")}
}
