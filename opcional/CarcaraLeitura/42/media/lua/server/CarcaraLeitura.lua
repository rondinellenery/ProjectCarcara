-- Somente servidor. Não modifica o personagem nem aceita mensagens do cliente.
if not isServer() then return end
local function read(f)
 local ok,v=pcall(f)
 if ok then return v end
end
local function clean(v)
 return tostring(v or ""):gsub("[%c]"," ")
end
local function capture()
 local players=getOnlinePlayers()
 local out={"CARCARA1"}
 for i=0,players:size()-1 do
  local p=players:get(i)
  local name=read(function() return p:getDescriptor():getForename().." "..p:getDescriptor():getSurname() end)
  local user=read(function() return p:getUsername() end)
  if name and user then
   table.insert(out,"P\t"..clean(user).."\t"..clean(name))
   local function emit(k,f)
    local v=read(f)
    if v~=nil then table.insert(out,k.."\t"..clean(v)) end
   end
   emit("recipes",function() return p:getKnownRecipes():size() end)
   emit("hours",function() return p:getHoursSurvived() end)
   emit("kills",function() return p:getZombieKills() end)
   emit("survivors",function() return p:getSurvivorKills() end)
   emit("profession",function() return p:getDescriptor():getProfession() end)
   emit("sex",function() if p:isFemale() then return "Feminino" else return "Masculino" end end)
   emit("health",function() return p:getBodyDamage():getOverallBodyHealth() end)
   for _,key in ipairs({"Weight","Calories","Proteins","Carbohydrates","Lipids"}) do
    emit(key,function() local n=p:getNutrition();return n["get"..key](n) end)
   end
   for _,key in ipairs({"Hunger","Thirst","Fatigue","Stress","Panic","Pain","Endurance","Boredom","Wetness","Unhappiness"}) do
    emit(key,function() local s=p:getStats();return s["get"..key](s) end)
   end
   for _,key in ipairs({"Strength","Fitness","Sprinting","Lightfoot","Nimble","Sneak","Axe","Blunt","SmallBlunt","LongBlade","SmallBlade","Spear","Maintenance","Aiming","Reloading","Woodwork","Cooking","Farming","Doctor","Electricity","Mechanics","Tailoring","MetalWelding","Blacksmith","Melting","Masonry","Pottery","Glassmaking","Carving","FlintKnapping","Butchering","Husbandry","Fishing","Trapping","PlantScavenging","Tracking"}) do
    emit("skill."..key,function() if Perks[key] then return p:getPerkLevel(Perks[key]) end end)
   end
   read(function()
    local parts=p:getBodyDamage():getBodyParts()
    local checked=0
    for j=0,parts:size()-1 do
     local part=parts:get(j)
     for _,k in ipairs({"bitten","scratched","bleeding","deepWounded","bandaged"}) do
      emit("wound",function() local v=part[k](part);checked=checked+1;if v then return tostring(part:getType()).." / "..k end end)
     end
    end
    if checked>0 and checked==parts:size()*5 then table.insert(out,"woundsChecked\t1") end
   end)
  end
 end
 local f=getFileWriter("carcara-observado.txt",true,false)
 if f then f:write(table.concat(out,"\n").."\nEND\n");f:close() end
end
local function tick() pcall(capture) end
Events.EveryOneMinute.Add(tick)
if Events.OnPlayerDeath then Events.OnPlayerDeath.Add(tick) end
if Events.OnZombieDead then
 local last=nil
 Events.OnZombieDead.Add(function()
  local now=read(function() return getTimestampMs() end)
  if now and (not last or now-last>=5000) then last=now;tick() end
 end)
end

-- Registro local de mortes. Exige o evento de morte e um golpe correspondente
-- no mesmo intervalo. Um agressor antigo isolado não identifica uma causa.
local hit=setmetatable({},{__mode="k"})
local function identity(p)
 local d=p:getDescriptor()
 local sid=tostring(p:getSteamID())
 if #sid~=17 or not sid:match("^%d+$") then return nil end
 return sid,clean(p:getUsername()),clean(d:getForename().." "..d:getSurname())
end
if Events.OnWeaponHitCharacter then
 Events.OnWeaponHitCharacter.Add(function(attacker,victim)
  pcall(function()
   if victim and instanceof(victim,"IsoPlayer") then hit[victim]={at=getTimestampMs(),source=attacker} end
  end)
 end)
end
local function death(victim)
 local at=getTimestampMs()
 local sid,user,name=identity(victim)
 if not sid then return end
 local kind,ksid,ku,kn="unknown","","",""
 local ev=hit[victim]
 hit[victim]=nil
 if ev and at>=ev.at and at-ev.at<=1000 and ev.source~=victim and ev.source==read(function()return victim:getAttackedBy() end) then
  if instanceof(ev.source,"IsoZombie") then kind="zombie"
  elseif instanceof(ev.source,"IsoPlayer") then
   local id,u,n=identity(ev.source)
   if id and id~=sid then kind,ksid,ku,kn="player",id,u,n end
  end
 end
 local f=getFileWriter("carcara-obitos.tsv",true,true)
 if f then f:write(table.concat({"D1",string.format("%.0f",at),sid,user,name,kind,ksid,ku,kn},"\t").."\n");f:close() end
end
if Events.OnPlayerDeath then Events.OnPlayerDeath.Add(function(v) pcall(death,v) end) end

-- Amostras persistentes no servidor. Sem inventário, chat ou posição.
local lastSample=setmetatable({},{__mode="k"})
local function sample(p,force,born)
 local sid,user,name=identity(p)
 if not sid or name=="" or user=="" then return end
 local at=getTimestampMs()
 if not force and lastSample[p] and at-lastSample[p]<60000 then return end
 local job=read(function() return p:getDescriptor():getCharacterProfession():getId() end)
   or read(function() return p:getDescriptor():getProfession() end)
 local fields={born and "C1" or "S2",string.format("%.0f",at),sid,user,name,(clean(job))}
 local n=read(function()return p:getNutrition() end)
 for _,key in ipairs({"Weight","Calories","Proteins","Lipids","Carbohydrates"}) do
  local v=read(function() return n["get"..key](n) end)
  table.insert(fields,(clean(v)))
 end
 local f=getFileWriter("carcara-vidas.tsv",true,true)
 if f then f:write(table.concat(fields,"\t").."\n");f:close();lastSample[p]=at end
end
local function sampleOnline()
 local list=getOnlinePlayers()
 for i=0,list:size()-1 do pcall(sample,list:get(i),false,false) end
end
Events.EveryOneMinute.Add(function() pcall(sampleOnline) end)
if Events.OnPlayerDeath then Events.OnPlayerDeath.Add(function(p) pcall(sample,p,true,false) end) end
-- Este evento pode não existir no servidor dedicado. Reconexão não cria vida.
if Events.OnNewGame then Events.OnNewGame.Add(function(p)
 if read(function()return p:getHoursSurvived() end)==0 then pcall(sample,p,true,true) end
end) end
