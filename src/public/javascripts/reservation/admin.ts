declare const competitionId:string;
declare const teamId:string;declare const token:string;declare const leagueId:string;
declare const resvId:string;
declare const io: BrowserSocketFactory;
var socket: BrowserSocket;
interface ReservationScope extends angular.IScope {currentLang:string;displayLang:string;competitionId:string;competition:CompetitionSummary;leagues:LeagueSummary[];resv:ReservationDetails;go(path:string):void;getLeagueName(id:string):string;time(time:string):string|undefined;langContent(data: LocalizedText[] & Partial<Record<LocalizedTextKey,object>> | null | undefined,target:LocalizedTextKey):object|string|undefined;teams:TeamSummary[];edit(slot:ReservationSlot):void;save(slot:ReservationSlot):void;teamFilter(value:TeamSummary,index:number):boolean;}
var app = angular.module("ReservationAdmin", ['ngTouch','ngAnimate', 'pascalprecht.translate', 'ngCookies','ui.select', 'ngSanitize', 'ngQuill']);

app.controller("ReservationAdminController", ['$scope', '$http', '$translate','$sce', function ($scope: ReservationScope, $http: angular.IHttpService, $translate: angular.translate.ITranslateService, $sce: angular.ISCEService) {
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

    const currentLang = $translate.proposedLanguage() || $translate.use();
    const availableLangs =  $translate.getAvailableLanguageKeys();
    $scope.currentLang = currentLang;
    $scope.displayLang = currentLang;

    
    $scope.competitionId = competitionId

    $scope.go = function (path: string) {
        window.location.href = path
    }

    $scope.getLeagueName = function (id: string){
        return($scope.leagues.find(l => l.id === id)!.name)
    }

    
    $http.get<LeagueSummary[]>("/api/competitions/leagues").then(function (response) {
        $scope.leagues = response.data
        $http.get<CompetitionSummary>("/api/competitions/" + competitionId).then(function (response) {
            $scope.competition = response.data
        })
    })

    $http.get<TeamSummary[]>("/api/competitions/" + competitionId + "/teams").then(function (response) {
        $scope.teams = response.data;
    })

    $scope.time = function(time: string){
        if(!time) return;
        let options: Intl.DateTimeFormatOptions = {weekday: "short", year: "numeric", month: "short", day: "numeric", hour: "numeric", minute: "numeric",timeZoneName:"short"};
        return(new Intl.DateTimeFormat(navigator.language, options).format(new Date(time).getTime()));
    }

    function updateList(){
        $http.get<ReservationDetails>(`/api/reservation/config/${competitionId}/${resvId}`).then(function (response) {
            $scope.resv = response.data;
            //Check 1st lang
            for(let l of $scope.resv.languages){
                if(l.language == $scope.displayLang && l.enable) return;
            }
    
            //Set alternative lang
            for(let l of $scope.resv.languages){
                if(l.enable){
                    $scope.displayLang = l.language;
                    return;
                }
            }
        })
    }
    updateList();

    $scope.edit = function(slot: ReservationSlot){
        slot.edit = true;
    }

    $scope.teamFilter = function(value: TeamSummary, index: number){
        if(!$scope.resv) return false;
        return !($scope.resv.slot.some(s => s.booked.some(b => b._id == value._id)))
    }

    $scope.save = function(slot){
        $http.put(`/api/reservation/admin/${competitionId}/${resvId}` , {
            slotId: slot.slotId,
            booked: slot.booked
        }).then(function (response) {
            Toast.fire({
                type: 'success',
                title: saved_mes
            })
            slot.edit = false;
        }, function (response: BrowserHttpError) {
            Toast.fire({
                type: 'error',
                title: "Error: " + response.statusText,
                html: response.data.msg
            })
        });
    }

    $scope.langContent = function(data: LocalizedText[] & Partial<Record<LocalizedTextKey,object>> | null | undefined, target: LocalizedTextKey){
        if(!data) return;
        if(data[target]) return data[target];
        data[target] = $sce.trustAsHtml(data.filter( function( value: LocalizedText ) {
            return value.language == $scope.displayLang;        
        })[0][target]);

        return(data[target]);
    }

    socket = io(window.location.origin, {
        transports: ['websocket']
    });

    socket.emit('subscribe', `reservation/${resvId}`);

    socket.on('update', function () {
        updateList();
    });
    socket.on('disconnect', function() {
        socket.emit('subscribe', `reservation/${resvId}`);
    })

    $(window).on('beforeunload', function () {
        socket.emit('unsubscribe', `reservation/${resvId}`);
    });

    
}]);
// Type-only file boundary; the asset builder retains classic-script globals.
export {};
