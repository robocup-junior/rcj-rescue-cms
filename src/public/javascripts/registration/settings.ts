declare const competitionId:string;
interface RegistrationSetting {league:string;enable?:boolean;deadline?:number;deadlineW?:Date;passCode?:string}
interface RegistrationConfig {registration:RegistrationSetting[];consentForm?:string}
interface RegistrationSettingsScope extends angular.IScope {competitionId:string;competition:RegistrationConfig;leagues:LeagueSummary[];go(path:string):void;getLeagueName(id:string):string;deadline(unixTime:number):string;applicationEnabled(league:RegistrationSetting):boolean;set():void;copy(league:string):void;deadlineColour(deadline:Date):string}
var app = angular.module("RegistrationSettings", ['ngTouch','ngAnimate', 'pascalprecht.translate', 'ngCookies']);

app.controller("RegistrationSettingsController", ['$scope', '$http', '$translate', function ($scope: RegistrationSettingsScope, $http: angular.IHttpService, $translate: angular.translate.ITranslateService) {
    const Toast = Swal.mixin({
        toast: true,
        position: 'top-end',
        showConfirmButton: false,
        timer: 3000
    });
    
    let saved_mes: string | undefined;
    $translate('document.saved').then(function (val) {
        saved_mes = val;
    }, function (translationId) {
    // = translationId;
    });
    
    $scope.competitionId = competitionId

    $scope.go = function (path: string) {
        window.location.href = path
    }

    $scope.getLeagueName = function (id: string){
        return($scope.leagues.find(l => l.id === id)!.name)
    }

    $scope.deadline = function(unixTime: number){
        let d = new Date(unixTime * 1000);
        let options: Intl.DateTimeFormatOptions = { weekday: "short", year: "numeric", month: "short", day: "numeric", hour: "numeric", minute: "numeric", second: "numeric",timeZoneName:"long" };
        return(new Intl.DateTimeFormat(navigator.language, options).format(d));
    }

    $scope.applicationEnabled = function (league: RegistrationSetting){
        if(!league.enable) return(false);
        let now = Math.floor( new Date().getTime() / 1000 );
        if(league.deadline! < now) return(false);
        return(true);
    }
    
    $http.get<LeagueSummary[]>("/api/competitions/leagues").then(function (response) {
        $scope.leagues = response.data
        console.log($scope.leagues)
        $http.get<RegistrationConfig>("/api/competitions/" + competitionId + "/registration").then(function (response) {
            $scope.competition = response.data

            for(let r of $scope.competition.registration){
                r.deadlineW = new Date(r.deadline! * 1000);
            }
            
            let addFlag = false;
            for(let l of $scope.leagues){
                if(! $scope.competition.registration.some(ap => ap.league === l.id)){
                    $scope.competition.registration.push({
                        league: l.id
                    })
                    addFlag = true;
                }
            }
            
            if(addFlag){
                console.log($scope.competition)
                $http.put("/api/competitions/" + $scope.competitionId + "/registration", $scope.competition).then(function (response) {
                    Toast.fire({
                        type: 'success',
                        title: saved_mes
                    })
                    $http.get<RegistrationConfig>("/api/competitions/" + competitionId + "/registration").then(function (response) {
                        $scope.competition = response.data
                        for(let r of $scope.competition.registration){
                            r.deadlineW = new Date(r.deadline! * 1000);
                        }
                    });
                }, function (response: BrowserHttpError) {
                    Toast.fire({
                        type: 'error',
                        title: "Error: " + response.statusText,
                        html: response.data.msg
                    })
                });
            }
            

        })
    })

    $scope.set = function(){
        let sendData = {
            registration: Array.from($scope.competition.registration),
            consentForm: $scope.competition.consentForm
        } 
        for(let r of sendData.registration){
            r.deadline = Math.round( r.deadlineW!.getTime() / 1000 );
        }
        $http.put("/api/competitions/" + $scope.competitionId + "/registration", sendData).then(function (response) {
            Toast.fire({
                type: 'success',
                title: saved_mes
            })
        }, function (response: BrowserHttpError) {
            Toast.fire({
                type: 'error',
                title: "Error: " + response.statusText,
                html: response.data.msg
            })
        });
    }

    $scope.copy = function(league: string){
        let link = `${location.protocol}//${location.host}/registration/${competitionId}/${league}`;
        if(navigator.clipboard){
            navigator.clipboard.writeText(link);
            Toast.fire({
                type: 'success',
                title: "Copied!",
                html: link
            });
        }else{
            Toast.fire({
                type: 'error',
                title: "Not supported!"
            });
        }
        
    }

    $scope.deadlineColour = function(deadline: Date){
        let today = new Date();
        let tomorrow = new Date();

        tomorrow.setDate(today.getDate() + 1);

        if(deadline > tomorrow) return '#bcffbc';
        if(deadline > today) return '#ffffc6';
        return '#ffcccc';
    }

    
}])

// Type-only file boundary; the asset builder retains classic-script globals.
export {};
