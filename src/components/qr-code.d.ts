declare module "qrcode-terminal/vendor/QRCode/index.js" {
 export default class QRCode {
   constructor(version:number,correction:number);
   addData(s:string):void;
   make():void;
   modules:boolean[][];
 }
}
